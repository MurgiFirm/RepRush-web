/**
 * Drill for `frontend/src/lib/account.ts`: who owns what is stored on the phone.
 * `node tools/checks/account-store.mjs [account.ts]`, under a second, no server.
 * Why it exists: a mistake here either loses an unsent workout or sends it as someone else.
 */
import { readFileSync } from 'node:fs'; import { createRequire } from 'node:module'; import assert from 'node:assert';
const ts=createRequire(process.env.TS_FROM ?? new URL('../../frontend/package.json', import.meta.url))('typescript');
const js=ts.transpileModule(readFileSync(process.argv[2]??new URL('../../frontend/src/lib/account.ts',import.meta.url),'utf8'),{compilerOptions:{module:'ESNext',target:'ES2020'}}).outputText;
let n=0; let limit=Infinity; const m=new Map();
const ls={getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>{let t=v.length+k.length;for(const[a,b]of m)if(a!==k)t+=a.length+b.length;if(t>limit)throw Error('quota');m.set(k,v)},removeItem:k=>m.delete(k),key:i=>[...m.keys()][i],get length(){return m.size}};
let ev=[],reloads=0,on; globalThis.window={localStorage:ls,dispatchEvent:e=>ev.push(e.type),addEventListener:(t,f)=>on=f,location:{reload:()=>reloads++}};
const load=()=>import('data:text/javascript,'+encodeURIComponent(js+'\n//'+n++));
const tok=id=>'x.'+Buffer.from(JSON.stringify({sub:id,email:'ü@x'})).toString('base64url')+'.y';
const Q='reprush_outbox_v1',op=(id,kind='logSet')=>({id,kind});
// 1 live login adopts
m.set('reprush_token',tok(7));m.set(Q,JSON.stringify([op('a')]));m.set('reprush_home_v1','{}');
let A=await load(); assert.equal(A.account(),'7'); assert.deepEqual(A.readMine(Q,[]),[op('a')]); assert(!m.has(Q)&&!m.has('reprush_home_v1')); assert(A.canSend());
// 2 expiry: keeps account, still writes, cannot send
A.expireToken(); assert.equal(A.account(),'7'); assert(!A.canSend()); A.writeMine(Q,[op('a'),op('b')]); assert(ev.includes('reprush:needs-login'));
// reload while expired
A=await load(); assert.equal(A.account(),'7'); assert.equal(A.readMine(Q,[]).length,2);
// 3 same person returns
A.setToken(tok(7)); assert(A.canSend()); assert.equal(A.readMine(Q,[]).length,2);
// 4 other person after expiry
A.writeMine('reprush_ranks_v1',{x:1}); A.expireToken(); const same=A.sameAccount(); A.setToken(tok(9)); assert(!same()); assert(A.canSend()); assert.deepEqual(A.readMine(Q,[]),[]); assert(m.has(Q+':7')&&!m.has('reprush_ranks_v1:7'));
// 5 log out and owner returns
A.leaveAccount(); assert.equal(A.account(),null); assert(!A.canSend()); A.setToken(tok(7)); assert.equal(A.readMine(Q,[]).length,2);
// 6 rollback join
m.set(Q,JSON.stringify([op('b'),op('c')])); A=await load(); assert.deepEqual(A.readMine(Q,[]).map(o=>o.id),(A.account(),['a','b','c'].slice(0,A.readMine(Q,[]).length)));assert.equal(A.readMine(Q,[]).length,3);
// 7 delete account
A.leaveAccount(true); assert(![...m.keys()].some(k=>k.endsWith(':7')));
// 8 unknown owner
m.clear(); m.set(Q,JSON.stringify([{id:'s',kind:'startSession',workoutType:'Leg day'},op('z')])); A=await load(); assert.equal(A.account(),null); assert(m.has(Q+':unclaimed'));
A.setToken(tok(9)); assert.deepEqual(A.readMine(Q,[]),[]); assert.deepEqual(A.unclaimedWork(),{title:'Leg day',sets:1}); A.answerUnclaimed(false); assert.equal(A.unclaimedWork(),null); A.leaveAccount(); A.setToken(tok(7)); A.answerUnclaimed(true); assert.equal(A.readMine(Q,[]).length,2); assert.equal(A.unclaimedWork(),null);
// 9 full phone: adoption with no room for two copies, then a write that does not fit
m.clear(); const big=JSON.stringify([{id:'a',kind:'logSet',p:'x'.repeat(500)}]); m.set('reprush_token',tok(7)); m.set(Q,big); limit=big.length+300; A=await load(); assert.equal(A.readMine(Q,[]).length,1); assert(m.has(Q+':7'));
assert.equal(A.writeMine(Q,[...A.readMine(Q,[]),{id:'b',p:'y'.repeat(900)}]),false); assert.equal(A.readMine(Q,[]).length,2); assert(ev.includes('reprush:storage-full')); limit=Infinity;
// 10 other tab
on({key:'reprush_account_v1',newValue:'9'}); assert.equal(reloads,1); m.set('reprush_token',tok(9)); assert.equal(A.account(),'7'); assert(!A.canSend());
// 12 one name per write (offline/core.ts): only its owner sees it, a log out keeps waiting and refused ones and clears the rest
m.clear(); m.set('reprush_token',tok(7)); A=await load(); A.writeMine('reprush_op_v2/a',op('a')); A.writeMine('reprush_refused_v1/b',{at:1}); A.writeMine('reprush_ranks_v1',{x:1});
A.leaveAccount(); A.setToken(tok(17)); assert.deepEqual(A.namesMine('reprush_op_v2/'),[]); A.setToken(tok(7)); assert.deepEqual([A.namesMine('reprush_op_v2/'),A.namesMine('reprush_refused_v1/')],[['a'],['b']]); assert(!m.has('reprush_ranks_v1:7'));
A.leaveAccount(true); assert(![...m.keys()].some(k=>k.endsWith(':7')));
// 11 storage blocked
Object.defineProperty(window,'localStorage',{get(){throw Error('SecurityError')}}); A=await load(); A.setToken(tok(7)); assert(A.canSend()); A.writeMine(Q,[1]); assert.deepEqual(A.readMine(Q,[]),[1]);
console.log('accounts ok');
