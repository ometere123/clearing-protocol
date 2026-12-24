#![no_std]
//! Confirms one remaining debt of a settled private round.
//!
//! A settled round leaves three Poseidon commitments on chain, one for each
//! remaining debt. Somebody who holds an amount and its salt can ask this
//! contract whether they open one of them. It reads the round and the
//! commitment from the chain itself, hashes with Stellar's own Poseidon
//! function, and answers who owes whom how much. It stores nothing, moves
//! nothing and needs no signature.
//!
//! Call it by simulation. In a sent transaction the amount and the salt would
//! be public for ever.

#[cfg(test)]
extern crate std;

use confidential_round_types::Round;
use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, Address, Bytes, BytesN, Env, IntoVal,
    Symbol, TryFromVal, Val, Vec, U256,
};

/// One copy of the inventory's types serves this contract and the gate.
#[path = "../../confidential-proof-gate/src/confidential_round_types.rs"]
mod confidential_round_types;

const MAX_AMOUNT: u32 = 1_000_000;
/// The first value in a remaining-debt commitment, see spec/INTERFACE.md.
const RESIDUAL_TAG: u32 = 2;

// circomlib's Poseidon over BN254 for six inputs, as in the circuit and the
// browser. scripts/poseidon-constants.cjs writes and checks both files.
const CELLS: u32 = 7;
const SBOX: u32 = 5;
const FULL_ROUNDS: u32 = 8;
const PARTIAL_ROUNDS: u32 = 63;
const ROW: usize = 32 * CELLS as usize;
static ROUND_CONSTANTS: &[u8; (FULL_ROUNDS + PARTIAL_ROUNDS) as usize * ROW] =
    include_bytes!("round_constants.bin");
static MDS: &[u8; CELLS as usize * ROW] = include_bytes!("mds.bin");
/// The BN254 scalar field. A larger value would be reduced silently, so two
/// salts could open one commitment.
const FIELD: [u8; 32] = [
    0x30, 0x64, 0x4e, 0x72, 0xe1, 0x31, 0xa0, 0x29, 0xb8, 0x50, 0x45, 0xb6, 0x81, 0x81, 0x58, 0x5d,
    0x28, 0x33, 0xe8, 0x48, 0x79, 0xb9, 0x70, 0x91, 0x43, 0xe1, 0xf5, 0x93, 0xf0, 0x00, 0x00, 0x01,
];

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// The gate or the inventory gave no usable answer for this round.
    RoundUnavailable = 1,
    NotSettled = 2,
    BadSlot = 3,
    BadAmount = 4,
    BadSalt = 5,
    /// The amount and the salt do not open the commitment on chain.
    DoesNotMatch = 6,
}

/// Wire-compatible with the gate's types. A test runs the real gate.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Payment {
    pub from: Address,
    pub to: Address,
    pub amount: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Settlement {
    pub ledger: u32,
    pub token: Address,
    pub payments: Vec<Payment>,
    pub residual_commitments: Vec<BytesN<32>>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Statement {
    pub debtor: Address,
    pub creditor: Address,
    /// What the debtor still owed when the round settled, in whole tokens.
    pub amount: u32,
    pub token: Address,
    pub settled_ledger: u32,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Gate,
    Inventory,
}

fn ask<T: TryFromVal<Env, Val>>(
    env: &Env,
    contract: &Address,
    name: &str,
    args: Vec<Val>,
) -> Result<T, Error> {
    match env.try_invoke_contract::<T, soroban_sdk::Error>(contract, &Symbol::new(env, name), args)
    {
        Ok(Ok(answer)) => Ok(answer),
        _ => Err(Error::RoundUnavailable),
    }
}

fn number(env: &Env, bytes: &[u8]) -> U256 {
    U256::from_be_bytes(env, &Bytes::from_slice(env, bytes))
}

fn table(env: &Env, raw: &[u8]) -> Vec<Vec<U256>> {
    let mut rows = Vec::new(env);
    for row in raw.as_chunks::<ROW>().0 {
        let mut cells = Vec::new(env);
        for cell in row.as_chunks::<32>().0 {
            cells.push_back(number(env, cell));
        }
        rows.push_back(cells);
    }
    rows
}

/// circomlib's `Poseidon(6)`, computed by Stellar's host function.
fn poseidon6(env: &Env, inputs: [U256; 6]) -> BytesN<32> {
    let mut state = Vec::from_array(env, [U256::from_u32(env, 0)]);
    for input in inputs {
        state.push_back(input);
    }
    let out = env.crypto_hazmat().poseidon_permutation(
        &state,
        Symbol::new(env, "BN254"),
        CELLS,
        SBOX,
        FULL_ROUNDS,
        PARTIAL_ROUNDS,
        &table(env, MDS),
        &table(env, ROUND_CONSTANTS),
    );
    let mut bytes = [0; 32];
    out.get_unchecked(0)
        .to_be_bytes()
        .copy_into_slice(&mut bytes);
    BytesN::from_array(env, &bytes)
}

#[contract]
pub struct DebtStatement;

#[contractimpl]
impl DebtStatement {
    /// The gate names its own inventory, so the two can never disagree.
    pub fn __constructor(env: Env, gate: Address) -> Result<(), Error> {
        let (_, inventory): (Address, Address) = ask(&env, &gate, "config", Vec::new(&env))?;
        env.storage().instance().set(&Key::Gate, &gate);
        env.storage().instance().set(&Key::Inventory, &inventory);
        Ok(())
    }

    /// Says what one debt still was when its round settled, if `amount` and
    /// `salt` open the commitment that the chain holds for it.
    pub fn check_remaining(
        env: Env,
        round_id: BytesN<32>,
        slot: u32,
        amount: u32,
        salt: BytesN<32>,
    ) -> Result<Statement, Error> {
        if slot > 2 {
            return Err(Error::BadSlot);
        }
        if amount > MAX_AMOUNT {
            return Err(Error::BadAmount);
        }
        if salt.to_array() >= FIELD {
            return Err(Error::BadSalt);
        }
        let store = env.storage().instance();
        let gate: Address = store.get(&Key::Gate).ok_or(Error::RoundUnavailable)?;
        let inventory: Address = store.get(&Key::Inventory).ok_or(Error::RoundUnavailable)?;
        let args: Vec<Val> = Vec::from_array(&env, [round_id.into_val(&env)]);

        let settlement: Settlement =
            ask::<Option<Settlement>>(&env, &gate, "get_settlement", args.clone())?
                .ok_or(Error::NotSettled)?;
        let domain: BytesN<32> = ask(&env, &gate, "domain_tag", args.clone())?;
        let round: Round = ask(&env, &inventory, "get_round", args)?;
        let debt = round.debts.get(slot).ok_or(Error::RoundUnavailable)?;
        let party = |i: u32| round.parties.get(i).ok_or(Error::RoundUnavailable);

        let found = poseidon6(
            &env,
            [
                U256::from_u32(&env, RESIDUAL_TAG),
                number(&env, &domain.to_array()),
                number(&env, &debt.record_id.to_array()),
                U256::from_u32(&env, slot),
                U256::from_u32(&env, amount),
                number(&env, &salt.to_array()),
            ],
        );
        if settlement.residual_commitments.get(slot) != Some(found) {
            return Err(Error::DoesNotMatch);
        }
        Ok(Statement {
            debtor: party(slot)?.address,
            creditor: party((slot + 1) % 3)?.address,
            amount,
            token: settlement.token,
            settled_ledger: settlement.ledger,
        })
    }

    pub fn config(env: Env) -> Result<(Address, Address), Error> {
        let store = env.storage().instance();
        Ok((
            store.get(&Key::Gate).ok_or(Error::RoundUnavailable)?,
            store.get(&Key::Inventory).ok_or(Error::RoundUnavailable)?,
        ))
    }
}

#[cfg(test)]
mod test;
