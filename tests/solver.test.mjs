import test from 'node:test';
import assert from 'node:assert/strict';
import {solve, compare, verify, validate, example} from '../site/solver.js';
import {quote} from '../site/quote.js';
import {checkSchema, validateData} from '../site/runtime/actions.js';
import {packet} from '../site/map.js';

const panel = (w,h,q=1) => ({name:'Part', w,h,q});
const small = {stock:{w:100,h:100,price:12.15},kerf:3,rotate:false,scraps:[],parts:[panel(100,100)]};

test('record console: avoids one sheet with two distinct offcuts',()=>{
  const {fresh,reuse,savedUSD}=compare(example);
  assert.deepEqual([fresh.newSheets,fresh.priceUSD,fresh.yieldPercent],[2,168,55.9]);
  assert.deepEqual([reuse.newSheets,reuse.priceUSD,reuse.yieldPercent,savedUSD],[1,84,81.7,84]);
  const checked=verify(example,solve(example,true));
  assert.deepEqual(checked,{parts:10,cuts:17,products:3329600,kerfLoss:46560,spare:700890,stock:4077050});
});

test('full board needs no cuts and zero kerf tiles exactly',()=>{
  assert.equal(verify(small,solve(small,false)).cuts,0);
  const square={...small,kerf:0,parts:[panel(50,50,4)]};
  const result=verify(square,solve(square,true));
  assert.deepEqual([result.parts,result.spare,result.kerfLoss,result.cuts],[4,0,0,3]);
});

test('blade width is consumed once per cut, never at a factory edge',()=>{
  const thin={...small,parts:[panel(48,100),panel(49,100)]};
  assert.equal(solve(thin,false).bought,1);
  assert.equal(verify(thin,solve(thin,false)).kerfLoss,300);
  assert.equal(solve({...thin,kerf:4},false).bought,2);
  assert.equal(solve({...small,parts:[panel(99,100)]},false),null);
  assert.equal(solve({...small,parts:[panel(97,100)]},false).cuts,1);
});

test('rotation is explicit and the grain lock changes feasibility',()=>{
  const j={...small,stock:{...small.stock,h:40},parts:[panel(40,100)]};
  assert.equal(solve(j,false),null);
  j.rotate=true;
  const p=solve(j,true);
  assert.equal(p.boards[0].parts[0].rotated,true);
  verify(j,p);
  assert.throws(()=>verify({...j,rotate:false},p),/grain/);
});

test('each remnant is finite and unavailable baselines stay null',()=>{
  const j={...small,parts:[panel(100,100,3)],scraps:[{w:100,h:100}]};
  const p=solve(j,true);
  assert.deepEqual([p.bought,p.reused,p.price],[2,1,24.3]);
  const rare={...small,parts:[panel(250,110)],scraps:[{w:250,h:110}]};
  assert.equal(compare(rare).fresh,null);
  assert.equal(compare(rare).savedUSD,null);
  assert.equal(solve(rare,true).price,0);
  assert.equal(solve({...rare,scraps:[]},true),null);
});

test('reject malformed and excessive inputs before search',()=>{
  for (const invalid of [{kerf:-1},{kerf:2.1},{rotate:1},{parts:[]},{parts:[panel(0,40)]},
    {parts:[panel(100,100,33)]},{parts:Array(4).fill(panel(1,1,18))},
    {scraps:Array(9).fill({w:42,h:42})},{stock:{...small.stock,price:2.113}}])
    assert.throws(()=>validate({...small,...invalid}));
});

test('independent verifier rejects forged parts, overlaps, cuts, cost or repeated boards',()=>{
  for (const mutate of [
    p=>p.boards[0].parts.pop(),
    p=>p.boards[0].parts[1].y=0,
    p=>p.boards[0].parts[0].code='X9',
    p=>p.boards[0].cuts[0].keep++,
    p=>p.boards[0].free.pop(),
    p=>p.price=0,
    p=>p.yield=100,
    p=>p.boards[0].cuts[0].code="Z9",
    p=>p.boards.push(p.boards.at(-1))
  ]) {
    const plan=solve(example,true);
    mutate(plan);
    assert.throws(()=>verify(example,plan));
  }
});

test('stateless bridge quote consumes only bounded anonymous data',()=>{
  const args={parts:[{w:620,h:290,q:4}],stock:{w:1220,h:610,price:38},
    scraps:[{w:635,h:600}],rotate:false,kerf:3};
  checkSchema(quote.inputSchema);
  validateData(quote.inputSchema,args);
  const result=quote.execute(args);
  assert.deepEqual([result.ok,result.fresh.priceUSD,result.reuse.priceUSD,result.savedUSD],[true,76,38,38]);
  assert.throws(()=>validateData(quote.inputSchema,{...args,name:'unexpected'}),/Unexpected/);
  assert.equal(quote.execute({...args,parts:[{w:2000,h:2000,q:2}]}).ok,false);
});

test('printable packet escapes names and includes all layouts',()=>{
  const j={...example,title:'<script>bad()</script>',parts:example.parts.map(p=>({...p,name:'<svg onload=bad()>'}))};
  const plan=solve(j,true);
  const html=packet(j,plan,verify(j,plan));
  assert.doesNotMatch(html,/<script>|<svg onload=/);
  assert.equal((html.match(/<section>/g)||[]).length,3);
  assert.match(html,/&lt;script&gt;/);
});

test('250 seeded projects conserve area, reproduce exactly and never increase purchases',()=>{
  let seed=847;
  const next=max=>{seed=1664525*seed+1013904223>>>0;return seed%max;};
  for (let i=0;i<250;i++) {
    const rect=()=>({w:1+next(1250),h:1+next(870)});
    const job={stock:{w:1220,h:800,price:41.25},scraps:Array.from({length:next(6)},rect),
      rotate:!!next(2),kerf:next(7),
      parts:Array.from({length:1+next(7)},()=>({name:'Part',q:1+next(5),...rect()}))};
    const base=solve(job,false), plan=solve(job,true,base);
    if (base) {
      verify(job,base);
      assert.ok(plan && plan.bought<=base.bought);
    }
    if (!plan) continue;
    assert.deepEqual(plan,solve(job,true));
    const r=verify(job,plan);
    assert.equal(r.stock,r.products+r.kerfLoss+r.spare);
  }
});
