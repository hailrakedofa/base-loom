'use strict';
const assert=require('node:assert/strict'), test=require('node:test'), C=require('../src/core.cjs');
const {amount,format,nextBase,charge,parse,simulate,normalize,trace,scenario}=C;
test('gwei values keep all nine fractional places in wei',()=>{
  assert.equal(amount('0.000000001'),1n);
  assert.equal(amount('38.443359375'),38443359375n);
  assert.equal(format(1n,'eth'),'0.000000000000000001');
  assert.equal(format(1000000000000000000n,'eth'),'1');
  assert.equal(format(-1n),'−0.000000001');
  let state=76n;
  for(let i=0;i<2200;i++){
    state=(48271n*state+1n)%1_000_000_000_000_001n;
    assert.equal(amount(format(state)),state);
  }
});
test('fraction precision, range, signs, whitespace and exponents are strict',()=>{
  for(const bad of ['NaN','1e-9','-1','+1','1.','1.0000000001',' 1','1 ','','1,1','1000000.000000001',2,null])assert.throws(()=>amount(bad));
  assert.equal(amount('1000000'),C.GWEI*1_000_000n);
  assert.equal(amount('00001.010'),1_010_000_000n);
});
test('target, full, empty and odd block limits use exact EIP recurrence',()=>{
  assert.equal(nextBase(24_000_000_000n,15_000_000n,30_000_000n),24_000_000_000n);
  assert.equal(nextBase(24_000_000_000n,30_000_000n,30_000_000n),27_000_000_000n);
  assert.equal(nextBase(24_000_000_000n,0n,30_000_000n),21_000_000_000n);
  assert.equal(nextBase(80_000n,5001n,5001n),90_004n);
  assert.equal(nextBase(80_000n,2500n,5001n),80_000n);
});
test('one-wei minimum is on upward moves only',()=>{
  assert.equal(nextBase(0n,2501n,5000n),1n);
  assert.equal(nextBase(1n,2501n,5000n),2n);
  assert.equal(nextBase(7n,0n,5000n),7n);
  assert.equal(nextBase(8n,0n,5000n),7n);
});
test('recurrence matches independent small-integer rational oracle',()=>{
  let s=96637;
  const rnd=max=>(s=(s*1664525+1013904223)>>>0)%max;
  for(let i=0;i<9600;i++){
    const limit=5000+rnd(2e6), target=Math.trunc(limit/2), used=rnd(limit+1), base=rnd(2e7);
    const q=Math.trunc(Math.abs(used-target)*base/(target*8));
    const expected=used===target?base:used>target?base+Math.max(1,q):base-q;
    assert.equal(nextBase(BigInt(base),BigInt(used),BigInt(limit)),BigInt(expected));
  }
});
test('supplied demand is the parent input for the next fee, never the current fee',()=>{
  const raw=scenario('surge'),before=simulate(raw);
  raw.blocks[5]='0';const after=simulate(raw);
  assert.deepEqual(after.slice(0,5),before.slice(0,5));
  assert.equal(after[5].base,before[5].base);
  assert.equal(after[6].base,nextBase(before[5].base,0n,30_000_000n));
  assert.notEqual(after[6].base,before[6].base);
});
test('synthetic surge hits covered, squeezed, blocked, and recovery states',()=>{
  const rows=simulate(scenario('surge'));
  assert.deepEqual(rows.slice(4,7).map(r=>r.fees[0].state),['covered','squeezed','blocked']);
  assert.equal(rows[5].base,38_443_359_375n);
  assert.equal(rows[5].fees[0].tip,1_556_640_625n);
  assert.equal(rows[5].fees[0].total,1_440_000_000_000_000n);
  assert.equal(rows[6].base,43_248_779_296n);
  assert.equal(rows[10].fees[0].state,'covered');
  assert.ok(rows.every(r=>r.fees[1].state==='covered'));
});
test('base has precedence over tip, including equal cap and zero-tip cases',()=>{
  assert.deepEqual(charge(10n,9n,4n,8n,10n),{state:'blocked',headroom:-1n,maxGasCost:90n});
  assert.equal(charge(10n,10n,4n,8n,10n).tip,0n);
  assert.equal(charge(10n,10n,0n,8n,10n).state,'covered');
  assert.equal(charge(10n,14n,4n,8n,10n).state,'covered');
  assert.equal(charge(10n,13n,4n,8n,10n).tip,3n);
  assert.equal(charge(0n,0n,0n,8n,10n).total,0n);
});
test('every valid fee quote is exact and never exceeds effective or limit cap',()=>{
  let cases=0;
  for(let cap=0n;cap<=22n;cap++)for(let tip=0n;tip<=cap;tip++)for(let base=0n;base<=24n;base++){
    const f=charge(base,cap,tip,17n,29n); cases++;
    assert.equal(f.headroom,cap-base);
    assert.equal(f.maxGasCost,29n*cap);
    if(base>cap){assert.equal(f.state,'blocked');assert.equal(f.total,undefined);continue;}
    assert.equal(f.price,base+f.tip);
    assert.equal(f.burn+f.reward,f.total);
    assert.equal(f.total,17n*f.price);
    assert.ok(f.tip<=tip&&f.price<=cap&&f.total<=f.maxGasCost);
  }
  assert.equal(cases,6900);
});
test('bad input cannot synthesize a quote or silently replace a scenario',()=>{
  for(const args of [[0n,0n,4999n],[0n,-1n,5000n],[0n,5001n,5000n],[-1n,0n,5000n],[0,0n,5000n]])assert.throws(()=>nextBase(...args));
  assert.throws(()=>charge(0n,10n,11n,1n,1n));
  assert.throws(()=>charge(0n,10n,1n,2n,1n));
  for(const patch of [{schema:'different'},{lanes:[]},{lanes:[{cap:'1',tip:'2'},{}]},{blocks:['1']},{blocks:Array(25).fill('0')},{blocks:['0','30000001']},{blockLimit:'1'},{txLimit:'0'},{txUsed:'45001'},{seed:'-1'}])assert.throws(()=>parse({...scenario('surge'),...patch}));
  assert.throws(()=>parse({...scenario('surge'),blocks:Array(2)}));
});
test('writable bookend lengths, exact big math and validity survive serialization',()=>{
  for(const key of ['surge','quiet','wei'])assert.deepEqual(simulate(normalize(JSON.parse(JSON.stringify(scenario(key))))),simulate(scenario(key)));
  const big={...scenario('surge'),seed:'1000000',blockLimit:'1000000000',txLimit:'1000000000',txUsed:'1000000000',blocks:Array(24).fill('1000000000')};
  const out=simulate(big);
  assert.equal(out.length,24);
  assert.ok(out.at(-1).base>BigInt(Number.MAX_SAFE_INTEGER));
  assert.equal(out[1].base,1125000000000000n);
  assert.equal(out[0].fees[0].maxGasCost,40000000000000000000n);
  assert.equal(simulate({...big,blocks:['0','0']}).length,2);
  assert.equal(normalize({...big,unrecognized:"drop me"}).unrecognized,undefined);
});
test('trace contains fixed exact wei columns, negative headroom and empty blocked cost',()=>{
 const lines=trace(scenario('surge')).trimEnd().split('\r\n').map(x=>x.split(','));
 assert.equal(lines.length,13);
 const keys=lines.shift();for(const line of lines)assert.equal(line.length,keys.length);
 const obj=i=>Object.fromEntries(keys.map((k,j)=>[k,lines[i][j]]));
 assert.equal(obj(5).base_fee_wei_per_gas,'38443359375');
 assert.equal(obj(5).a_total_wei,'1440000000000000');
 assert.equal(obj(6).a_fee_status,'blocked');
 assert.equal(obj(6).a_headroom_wei_per_gas,'-3248779296');
 assert.equal(obj(6).a_total_wei,'');
 assert.equal(obj(6).b_effective_wei_per_gas,'45248779296');
});
