// Times the private judge path three times on the live site: it waits 3 seconds before most clicks, tries three attacks and settles on Testnet.
process.env.BASE ||= 'https://the-clearing-protocol.vercel.app'; process.env.OUT ||= require('path').join(require('os').tmpdir(), 'time-judge-path');
require('fs').mkdirSync(process.env.OUT,{recursive:true});
const { chromium, BASE, LONG, title, press, settledOrError } = require('./private-round-lib.cjs');
(async()=>{ const all=[]; const b=await chromium.launch();
 for(let n=1;n<=3;n++){ const page=await(await b.newContext({viewport:{width:1280,height:900}})).newPage(); const t0=Date.now(); const m={}; const mark=k=>{m[k]=Math.round((Date.now()-t0)/100)/10}; const read=()=>page.waitForTimeout(3000);
  try{ await page.goto(BASE+'/private/recorded'); await page.locator('[data-same=true]').waitFor(); mark('recorded_ready');
  await page.goto(BASE+'/private'); await title(page,'Create a round'); const s=Date.now(); await read(); mark('start_click'); await press(page,'Start a test round'); await settledOrError(page,title(page,'Enter the debts')); mark('joined');
  for(const [btn,next] of [['Enter the debts','Accept the debts'],[/^Accept/,'Set limits'],['Set limits','Make the proof'],['Make the proof','Approve the settlement']]){ await read(); if(btn instanceof RegExp) await page.getByRole('button',{name:btn}).click(LONG); else await press(page,btn); await settledOrError(page,title(page,next)); mark(next); }
  for(const p of ['Acacia','Baobab','Cedar']){ await press(page,'Approve as '+p); await settledOrError(page,page.locator('.pr-list li',{hasText:new RegExp('^'+p)}).getByText('Approved').waitFor(LONG)); } mark('approved');
  for(const [a,id] of [['Change a payment','payment'],['Use a bad proof','proof'],['Leave out a signature','signature']]){ await press(page,'Try '+a); await page.locator(`[data-attack=${id}]`).waitFor(LONG);} mark('three_attacks');
  await read(); await press(page,'Settle on Testnet'); await settledOrError(page,title(page,'Settled')); mark('settled'); m.private_seconds=Math.round((Date.now()-s)/1000); m.tx=await page.getByRole('link',{name:'See the transaction'}).getAttribute('href',LONG);
  }catch(e){ m.error=e.message.slice(0,300); mark('failed_at'); await page.screenshot({path:process.env.OUT+`/fail${n}.png`}); }
  all.push(m); console.log(n,JSON.stringify(m)); await page.context().close(); }
 await b.close(); })();
