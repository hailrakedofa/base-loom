"use strict";
const Core = (() => {
  const GWEI=1_000_000_000n, ETH=GWEI*GWEI, MAX_FEE=1_000_000n*GWEI, MAX_GAS=1_000_000_000n;
  const SCALE=Object.freeze({wei:1n,gwei:GWEI,eth:ETH});
  function integer(text, min, max, label){
    if(typeof text!=="string"||text.length>24||!/^\d+$/.test(text))throw new Error(label+" must be a whole number.");
    const n=BigInt(text);
    if(n<min||n>max)throw new Error(label+" must be between "+min+" and "+max+".");
    return n;
  }
  function amount(text,label="Fee",max=MAX_FEE){
    if(typeof text!=="string"||text.length>25||!/^\d+(?:\.\d{1,9})?$/.test(text))throw new Error(label+" must be a decimal with up to 9 fractional digits.");
    const [i,f=""]=text.split(".");
    const value=BigInt(i)*GWEI+BigInt(f.padEnd(9,"0"));
    if(value>max)throw new Error(label+" must be at most "+format(max)+ " gwei.");
    return value;
  }
  function format(value,unit="gwei"){
    const scale=SCALE[unit];
    if(typeof value!=="bigint"||!scale)throw new TypeError("An integer BigInt and known unit are required.");
    const sign=value<0n?"−":"",n=value<0n?-value:value;
    const fraction=(n%scale).toString().padStart(scale.toString().length-1,"0").replace(/0+$/,"");
    return sign+(n/scale).toString()+(fraction?"."+fraction:"");
  }
  function nextBase(base,used,limit){
    if([base,used,limit].some(x=>typeof x!=="bigint")||base<0n||limit<5000n||used<0n||used>limit)throw new RangeError("Invalid block inputs.");
    const target=limit/2n, diff=used-target;
    if(diff===0n)return base;
    const mag=base*(diff<0n?-diff:diff)/target/8n;
    return diff>0n ? base+(mag<1n?1n:mag) : base-mag;
  }
  function charge(base,cap,tip,used,limit){
    if([base,cap,tip,used,limit].some(x=>typeof x!=="bigint"||x<0n)||tip>cap||used>limit)throw new RangeError("Invalid fee envelope.");
    const maxGasCost=cap*limit;
    if(cap<base)return {state:"blocked",maxGasCost,headroom:cap-base};
    const headroom=cap-base, p=tip<headroom?tip:headroom,price=base+p;
    return {state:p<tip?"squeezed":"covered",tip:p,price,headroom,burn:base*used,reward:p*used,total:price*used,maxGasCost};
  }
  function parse(input) {
    if(!input||typeof input!=="object"||input.schema!=="base-loom/v1")throw new Error("Choose a Base Loom v1 scenario.");
    if(!Array.isArray(input.blocks)||input.blocks.length<2||input.blocks.length>24)throw new Error("Use 2–24 blocks.");
    const blockLimit=integer(input.blockLimit,5000n,MAX_GAS,"Block gas limit");
    const txLimit=integer(input.txLimit,1n,blockLimit,"Example gas limit"), txUsed=integer(input.txUsed,1n,txLimit,"Example gas used");
    const seed=amount(input.seed,"Starting base fee");
    const blocks=Array.from(input.blocks,(p,i)=>integer(p,0n,blockLimit,"Block "+String(i+1)+" gas used"));
    if(!Array.isArray(input.lanes)||input.lanes.length!==2)throw new Error("Two fee profiles are required.");
    const lanes=Array.from(input.lanes,(l,i)=>{
      const label=i===0?"A":"B",cap=amount(l?.cap,"Cap "+label),tip=amount(l?.tip,"Tip "+label);
      if(tip>cap)throw new Error("Profile "+label+": tip limit cannot exceed the total cap.");
      return {cap,tip};
    });
    return {blockLimit,txLimit,txUsed,blocks,seed,lanes};
  }
  function normalize(input){
    const p=parse(input);
    return {schema:"base-loom/v1",seed:format(p.seed),blockLimit:String(p.blockLimit),txLimit:String(p.txLimit),txUsed:String(p.txUsed),lanes:p.lanes.map(l=>({cap:format(l.cap),tip:format(l.tip)})),blocks:p.blocks.map(String)};
  }
  function simulate(raw){
    const {blockLimit,txLimit,txUsed,blocks,seed,lanes}=parse(raw);
    let base=seed;
    return blocks.map((gas,i)=>{
      const thisBase=base, next=nextBase(base,gas,blockLimit);
      const fees=lanes.map(l=>charge(base,l.cap,l.tip,txUsed,txLimit));
      base=next;
      return {index:i+1,gas,target:blockLimit/2n,limit:blockLimit,base:thisBase,next,delta:next-thisBase,fees};
    });
  }
  function trace(raw) {
    const rows=simulate(raw),p=parse(raw);
    const fields=["block","gas_used","block_gas_limit","gas_target","base_fee_wei_per_gas","next_base_fee_wei_per_gas","delta_wei_per_gas","example_gas_limit","example_gas_used"];
    const laneCols=["cap_wei_per_gas","requested_tip_wei_per_gas","fee_status","headroom_wei_per_gas","actual_tip_wei_per_gas","effective_wei_per_gas","burn_wei","reward_wei","total_wei","gas_limit_times_cap_wei"];
    const pack=(f,l)=>[l.cap,l.tip,f.state,f.headroom,f.tip??"",f.price??"",f.burn??"",f.reward??"",f.total??"",f.maxGasCost];
    return [fields.concat(laneCols.map(c=>"a_"+c),laneCols.map(c=>"b_"+c)).join(","),...rows.map(r=>[r.index,r.gas,r.limit,r.target,r.base,r.next,r.delta,p.txLimit,p.txUsed,...pack(r.fees[0],p.lanes[0]),...pack(r.fees[1],p.lanes[1])].join(","))].join("\r\n")+"\r\n";
  }
  const limits="30000000", usual={schema:"base-loom/v1", blockLimit:limits, txLimit:"45000",txUsed:"36000"};
  function scenario(key){
    if(key==="quiet")return {...usual,seed:"18",lanes:[{cap:"20",tip:"2"},{cap:"16",tip:"1"}],blocks:[0,15000000,0,7500000,15000000,0,0,9000000,15000000,15000000,0,15000000].map(String)};
    if(key==="wei")return {...usual,seed:"0.000000001",lanes:[{cap:"0.000000003",tip:"0.000000001"},{cap:"0.000000008",tip:"0.000000002"}],blocks:[30000000,0,30000000,15000000,30000000,0,0,24000000,15000000,0,30000000,0].map(String)};
    return {...usual,seed:"24",lanes:[{cap:"40",tip:"4"},{cap:"52",tip:"2"}],blocks:[15000000,30000000,30000000,30000000,30000000,30000000,30000000,0,0,0,15000000,15000000].map(String)};
  }
  return Object.freeze({GWEI,ETH,amount,format,nextBase,charge,parse,normalize,simulate,trace,scenario});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=Core;
