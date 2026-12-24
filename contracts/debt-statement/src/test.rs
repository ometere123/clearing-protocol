use super::*;
use clearing_confidential_groth16_verifier::Groth16Verifier;
use clearing_confidential_proof_gate::{ConfidentialProofGate, ConfidentialProofGateClient, Proof};
use clearing_confidential_round::{ConfidentialRound, ConfidentialRoundClient};
use clearing_test_token::{ClearingTestToken, ClearingTestTokenClient};
use soroban_sdk::{testutils::Ledger as _, String as SorobanString};

/// What stays open in the example round of 240: circuits/fixtures/rounds.json.
const LEFT: [u32; 3] = [20, 10, 0];

fn hex(text: &str) -> std::vec::Vec<u8> {
    (0..text.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(&text[i..i + 2], 16).unwrap())
        .collect()
}

fn word(env: &Env, value: &serde_json::Value) -> BytesN<32> {
    let bytes: [u8; 32] = hex(value.as_str().unwrap()).try_into().unwrap();
    BytesN::from_array(env, &bytes)
}

struct World<'a> {
    env: Env,
    statement: DebtStatementClient<'a>,
    id: BytesN<32>,
    parties: [Address; 3],
    token: Address,
}

/// Runs the real inventory, gate, verifier and proof, so that every value the
/// contract reads was written by the code that is live on Testnet.
fn world<'a>(settle: bool) -> World<'a> {
    let env = Env::default();
    let v: serde_json::Value =
        serde_json::from_str(include_str!("../../../circuits/fixtures/rounds.json")).unwrap();
    let passphrase = Bytes::from_slice(&env, v["passphrase"].as_str().unwrap().as_bytes());
    let network = env.crypto().sha256(&passphrase).to_array();
    env.ledger().set_network_id(network);
    env.ledger().set_sequence_number(10);
    env.mock_all_auths();
    let address = |value: &serde_json::Value| {
        Address::from_string(&SorobanString::from_str(&env, value.as_str().unwrap()))
    };
    let [verifier, inventory, token, gate] =
        ["verifier", "inventory", "token", "gate"].map(|name| address(&v[name]));
    env.register_at(&verifier, Groth16Verifier, ());
    env.register_at(&inventory, ConfidentialRound, ());
    env.register_at(&token, ClearingTestToken, ());
    env.register_at(&gate, ConfidentialProofGate, (&verifier, &inventory));
    let parties = [0, 1, 2].map(|i| address(&v["parties"][i]));
    let statement = env.register(DebtStatement, (&gate,));

    let demo = &v["rounds"]["demo"];
    let id = word(&env, &demo["round_id"]);
    let mut inputs = Vec::new(&env);
    for value in demo["public_inputs"].as_array().unwrap() {
        inputs.push_back(word(&env, value));
    }
    let rounds = ConfidentialRoundClient::new(&env, &inventory);
    let key = BytesN::from_array(&env, &[5; 32]);
    let sealed = |len: usize| Bytes::from_slice(&env, &std::vec![1u8; len]);
    let expires = v["expires_ledger"].as_u64().unwrap() as u32;
    rounds.open_round(
        &parties[0],
        &key,
        &id,
        &token,
        &Vec::from_array(&env, parties.clone()),
        &expires,
    );
    for party in &parties {
        rounds.join_round(&id, party, &key);
        ClearingTestTokenClient::new(&env, &token).mint(party, &1_000_000_000);
    }
    for slot in 0..3u32 {
        let commitment = inputs.get_unchecked(4 + slot);
        rounds.propose_debt(&id, &slot, &commitment, &sealed(125), &sealed(125));
        rounds.accept_debt(&id, &slot, &commitment);
        let policy = inputs.get_unchecked(7 + slot);
        rounds.set_policy(&id, &parties[slot as usize], &policy, &sealed(221));
    }
    if settle {
        let raw = hex(demo["proof"].as_str().unwrap());
        let proof = Proof {
            a: BytesN::from_array(&env, raw[0..64].try_into().unwrap()),
            b: BytesN::from_array(&env, raw[64..192].try_into().unwrap()),
            c: BytesN::from_array(&env, raw[192..256].try_into().unwrap()),
        };
        ConfidentialProofGateClient::new(&env, &gate).settle_private(&id, &proof, &inputs);
    }
    World {
        statement: DebtStatementClient::new(&env, &statement),
        env,
        id,
        parties,
        token,
    }
}

/// The fixed test salts of circuits/scripts/make-vector.mjs.
fn salt(env: &Env, slot: u32) -> BytesN<32> {
    let label = std::format!("TEST ONLY demo residual {slot}");
    let seed = env
        .crypto()
        .sha256(&Bytes::from_slice(env, label.as_bytes()));
    let mut out = env.crypto().sha256(&seed.to_bytes().into()).to_array();
    out[0] &= 0x1f;
    BytesN::from_array(env, &out)
}

#[test]
fn confirms_each_remaining_debt() {
    let w = world(true);
    for slot in 0..3u32 {
        let left = LEFT[slot as usize];
        let got = w
            .statement
            .check_remaining(&w.id, &slot, &left, &salt(&w.env, slot));
        assert_eq!(
            got,
            Statement {
                debtor: w.parties[slot as usize].clone(),
                creditor: w.parties[(slot as usize + 1) % 3].clone(),
                amount: left,
                token: w.token.clone(),
                settled_ledger: 10,
            }
        );
    }
}

#[test]
fn refuses_every_other_statement() {
    let w = world(true);
    let good = salt(&w.env, 0);
    let ask = |slot: u32, amount: u32, salt: &BytesN<32>| {
        w.statement
            .try_check_remaining(&w.id, &slot, &amount, salt)
            .unwrap_err()
            .unwrap()
    };
    for amount in [0, 19, 21, 100, MAX_AMOUNT] {
        assert_eq!(ask(0, amount, &good), Error::DoesNotMatch);
    }
    // Another debt's place, another debt's salt.
    assert_eq!(ask(1, 20, &good), Error::DoesNotMatch);
    assert_eq!(ask(0, 20, &salt(&w.env, 1)), Error::DoesNotMatch);
    assert_eq!(ask(3, 20, &good), Error::BadSlot);
    assert_eq!(ask(0, MAX_AMOUNT + 1, &good), Error::BadAmount);
    // The same salt plus the field size would hash the same if it were reduced.
    let mut carry = 0u16;
    let mut twin = good.to_array();
    for i in (0..32).rev() {
        let sum = u16::from(twin[i]) + u16::from(FIELD[i]) + carry;
        twin[i] = sum as u8;
        carry = sum >> 8;
    }
    assert_eq!(
        ask(0, 20, &BytesN::from_array(&w.env, &twin)),
        Error::BadSalt
    );
    assert_eq!(
        ask(0, 20, &BytesN::from_array(&w.env, &FIELD)),
        Error::BadSalt
    );
}

#[test]
fn refuses_a_round_that_did_not_settle() {
    let w = world(false);
    let ask = |id: &BytesN<32>| {
        w.statement
            .try_check_remaining(id, &0, &20, &salt(&w.env, 0))
            .unwrap_err()
            .unwrap()
    };
    assert_eq!(ask(&w.id), Error::NotSettled);
    assert_eq!(
        ask(&BytesN::from_array(&w.env, &[9; 32])),
        Error::NotSettled
    );
}

#[test]
fn needs_no_signature_and_changes_nothing() {
    let w = world(true);
    w.env.set_auths(&[]);
    w.statement
        .check_remaining(&w.id, &0, &20, &salt(&w.env, 0));
    let used = w.env.cost_estimate().resources();
    assert_eq!((used.write_entries, used.write_bytes), (0, 0));
}
