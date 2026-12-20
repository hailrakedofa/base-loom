(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const fields=['seed','blockLimit','txLimit','txUsed','capA','tipA','capB','tipB'];
  const types={covered:'Full tip',squeezed:'Tip squeezed',blocked:'Below base'};
  const money=(v,u="gwei")=>Core.format(v,u)+" "+(u==="eth"?"ETH":u);
  const whole=v=>v.toString().replace(/\B(?=(\d{3})+(?!\d))/g,",");
  let model=Core.scenario('surge'), index=5, rows=[], parsed, snapshot=null, preset='surge', generation=0;
  const clone=m=>JSON.parse(JSON.stringify(m));
  const state=()=>({model:clone(model),index,preset});
  function remember(){snapshot=state();}
  function inputValues(){
    for(const f of fields.slice(0,4))$(f).value=model[f];
    for(const [i,k] of [[0,'A'],[1,'B']]){
      $('cap'+k).value=model.lanes[i].cap;$('tip'+k).value=model.lanes[i].tip;
    }
    $('used').value=model.blocks[index];
    $('preset').value=preset;
  }
  function note(s){$('notice').textContent=s;}
  function choose(i, focus=false){
    if(!Number.isInteger(i)||i<0||i>=model.blocks.length||!rows.length)return;
    index=i;$('used').value=model.blocks[i];render();
    const btn=$('blocks').children[i];
    if(focus)btn?.focus({preventScroll:true});
    if(btn){
      const rail=$('blocks'),gap=btn.offsetLeft-rail.offsetLeft;
      if(gap<rail.scrollLeft)rail.scrollLeft=gap;
      if(gap+btn.offsetWidth>rail.scrollLeft+rail.clientWidth)rail.scrollLeft=gap+btn.offsetWidth-rail.clientWidth;
    }
  }
  function usageGas(fraction){const n=parsed.blockLimit;return fraction===0?0n:fraction===1?n:n/2n;}
  function chart(){
    if(!rows.length)return;
    const svg=$('chart'), width=Math.max(275,Math.floor(svg.parentElement.clientWidth)), narrow=width<580;
    const height=narrow?221:276, pad=narrow?43:58, right=width-17, top=18, low=height-58, bottom=height-25;
    const peak=[...rows.map(x=>x.base),...parsed.lanes.map(l=>l.cap),1n].reduce((a,b)=>a>b?a:b);
    const p=peak.toString().length, magnitude=10n**BigInt(Math.max(p-2,0));
    const max=((peak+magnitude-1n)/magnitude)*magnitude;
    const ratio=(a,b)=>Number(a*1_000_000n/b)/1_000_000;
    const x=i=>pad+(right-pad)*(i+0.5)/rows.length;
    const y=v=>low-ratio(v,max)*(low-top);
    const guides=Array.from({length:5},(_,i)=>{
      const v=max*BigInt(i)/4n, yy=y(v);
      return '<line x1="'+pad+'" y1="'+yy+'" x2="'+right+'" y2="'+yy+'" class="gr"/><text x="'+(pad-7)+'" y="'+(yy+3)+'" text-anchor="end">'+Core.format(v,max<1000n?'wei':'gwei')+'</text>';
    }).join('');
    const markWidth=Math.min(27,(right-pad)/rows.length*0.49), s=x(index);
    const bars=rows.map((r,i)=>{
      const h=ratio(r.gas,r.limit)*22;
      return '<rect class="'+(index===i?'selbar':'bar')+'" x="'+(x(i)-markWidth/2)+'" y="'+(bottom-h)+'" width="'+markWidth+'" height="'+h+'" rx="2"/>';
    }).join('');
    const xp=rows.map((r,i)=>x(i)+','+y(r.base));
    const fill=[pad+','+low,...xp,right+','+low].join(' ');
    const points=rows.map((r,i)=>'<circle cx="'+x(i)+'" cy="'+y(r.base)+'" r="'+(i===index?5.8:2.5)+'" class="'+(i===index?'seldot':'dot')+'"/>').join('');
    const caps=parsed.lanes.map((l,i)=>'<line x1="'+pad+'" x2="'+right+'" y1="'+y(l.cap)+'" y2="'+y(l.cap)+'" class="capline '+(i?'cb':'ca')+'"/>').join('');
    svg.setAttribute('viewBox','0 0 '+width+' '+height);
    svg.innerHTML='<defs><linearGradient id="feeArea" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#b6f18d" stop-opacity=".24"/><stop offset="1" stop-color="#b6f18d" stop-opacity="0"/></linearGradient></defs>'+
     '<text x="'+(pad-7)+'" y="9" text-anchor="end">'+(max<1000n?'wei':'gwei')+'</text>'+guides+
     '<polygon points="'+fill+'" fill="url(#feeArea)"/>'+caps+
     '<line class="cursorLine" x1="'+s+'" x2="'+s+'" y1="'+top+'" y2="'+bottom+'"/>'+
     '<polyline points="'+xp.join(' ')+'" class="pathline"/>'+points+bars+'<line class="gr" x1="'+pad+'" x2="'+right+'" y1="'+(bottom+.5)+'" y2="'+(bottom+.5)+'"/>'+
     rows.map((r,i)=>i===index||i===0||i===rows.length-1||(!narrow&&rows.length<=14)?'<text class="'+(i===index?'seltext':'')+'" x="'+x(i)+'" y="'+(bottom+15)+'" text-anchor="middle">'+(i+1)+'</text>':'').join('');
  }
  function yunit(rows){
    const hi=rows.reduce((a,r)=>r.base>a?r.base:a,0n);
    return hi<1000n?'wei':'gwei';
  }
  function rail(){
    if($('blocks').children.length!==rows.length){
      const items=rows.map((r,i)=>{
        const b=document.createElement('button');b.type='button';b.textContent=String(i+1).padStart(2,'0');
        b.addEventListener('click',()=>choose(i));
        b.addEventListener('keydown',e=>{
          if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
          e.preventDefault();
          const next=e.key==='Home'?0:e.key==='End'?rows.length-1:i+(e.key==='ArrowLeft'?-1:1);
          choose(Math.min(rows.length-1,Math.max(0,next)),true);
        });
        return b;
      });
      $('blocks').replaceChildren(...items);
    }
    rows.forEach((r,i)=>{
      const b=$('blocks').children[i];
      b.setAttribute('aria-pressed',String(i===index));
      b.setAttribute('aria-label','Block '+String(r.index).padStart(2,'0')+', '+money(r.base,yunit(rows))+' base fee');
      b.title='Block '+r.index+' · '+money(r.base,yunit(rows));
    });
    $('railHint').textContent=rows.length+' blocks · ← → to step';
  }
  function summary(){
    const output=parsed.lanes.map((_,i)=>{
      const tally=rows.reduce((m,r)=>(m[r.fees[i].state]++,m),{covered:0,squeezed:0,blocked:0});
      const aria=Object.keys(tally).filter(s=>tally[s]).map(s=>tally[s]+' '+types[s].toLowerCase()).join(', ');
      return '<div class="stripe '+(i?'b':'a')+'"><b>'+ (i?'B':'A')+'</b><div class="segments" role="img" aria-label="Profile '+(i?'B':'A')+': '+aria+'">'+rows.map(r=>'<span class="'+r.fees[i].state+'" title="Block '+r.index+': '+types[r.fees[i].state]+'" aria-hidden="true"></span>').join('')+'</div><span>'+tally.blocked+' below base</span></div>';
    });
    $('summary').innerHTML=output.join('');
  }
  function fees(elem,f,i){
    const id=i?'B':'A',u=yunit(rows);
    const cell=(title,value)=>'<div><dt>'+title+'</dt><dd>'+value+'</dd></div>';
    const data=f.state==='blocked'
      ? cell('Short of base',money(-f.headroom,u))+cell('Gas limit × cap',money(f.maxGasCost,'eth'))
      : cell('Fee per gas',money(f.price,u))+cell('Tip per gas',money(f.tip,u))+cell('Base fee burned',money(f.burn,'eth'))+
        cell('Priority fee',money(f.reward,'eth'))+cell('Gas limit × cap',money(f.maxGasCost,'eth'));
    elem.innerHTML='<div class="fee-head"><h3>Profile '+id+'</h3><span class="status-pill '+f.state+'">'+types[f.state]+'</span></div>'+
      '<div class="fee-total"><span>'+(f.state==='blocked'?'Cap does not cover the base fee':'Example total · ETH')+'</span><strong>'+(f.state==='blocked'?'Not priced':Core.format(f.total,'eth'))+'</strong></div><dl>'+data+'</dl>';
  }
  function trace(){
    if(!$('trace').parentElement.open)return;
    const u=yunit(rows);
    $('trace').innerHTML='<table><caption>Block fee trace · '+u+' per gas; example totals in ETH</caption><thead><tr><th scope="col">Block</th><th scope="col">Gas used</th><th scope="col">Base</th><th scope="col">Next base</th><th scope="col">A status / total</th><th scope="col">B status / total</th></tr></thead><tbody>'+
      rows.map(r=>'<tr><th scope="row">'+r.index+'</th><td>'+whole(r.gas)+'</td><td>'+Core.format(r.base,u)+'</td><td>'+Core.format(r.next,u)+'</td>'+r.fees.map(f=>'<td>'+types[f.state]+(f.total===undefined?'':' / '+Core.format(f.total,'eth'))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }
  function render(){
    try{
      parsed=Core.parse(model); rows=Core.simulate(model);
    }catch(err){
      rows=[]; $('error').hidden=false;$('error').textContent=err.message;
      $('chart').replaceChildren();$('blocks').replaceChildren();$('summary').replaceChildren();$('trace').replaceChildren();
      $('blockLabel').textContent=String(index+1).padStart(2,'0');$('railHint').textContent='';
      $('baseNow').textContent='–';$('baseNext').textContent='–';$('explain').textContent='Correct the scenario input to calculate.';
      $('feeA').textContent='Profile A unavailable';$('feeB').textContent='Profile B unavailable';
      for(const k of ['export','save','prev','next','append','remove','empty','target','full'])$(k).disabled=true;
      $('undo').disabled=!snapshot;
      return;
    }
    $('error').hidden=true;$('error').textContent=''; chart();rail();summary();trace();
    const r=rows[index],u=yunit(rows);
    $('blockLabel').textContent=String(r.index).padStart(2,'0');
    $('baseNow').textContent=money(r.base,u);$('baseNext').textContent=money(r.next,u);
    const d=r.delta;
    $('explain').textContent=whole(r.gas)+' / '+whole(r.limit)+' gas used. Target '+whole(r.target)+'. '+
      (d===0n ? 'No change to the next fee.' : 'Next fee '+(d>0n?'rises':'falls')+' by '+money(d<0n?-d:d,u)+'.');
    fees($('feeA'),r.fees[0],0);fees($('feeB'),r.fees[1],1);
    for(const k of ['save','export','empty','target','full'])$(k).disabled=false;
    $('prev').disabled=index===0;$('next').disabled=index===rows.length-1;
    $('append').disabled=rows.length===24;$('remove').disabled=rows.length===2;$('undo').disabled=!snapshot;
  }
  function custom(){preset='custom';$('preset').value=preset;}
  function edit(k,value){
    generation++;
    custom();note('');
    if(k==='used')model.blocks[index]=value;
    else if(k.startsWith('cap')||k.startsWith('tip'))model.lanes[k.endsWith('A')?0:1][k.slice(0,-1)]=value;
    else model[k]=value;
    render();
  }
  for(const k of fields.concat('used')){
    $(k).addEventListener('focus',()=>{$(k).dataset.entry=$(k).value;});
    $(k).addEventListener('input',()=>{
      if($(k).dataset.entry!==undefined){remember();delete $(k).dataset.entry;}
      edit(k,$(k).value);
    });
  }
  $('preset').addEventListener('change',()=>{generation++;remember();preset=$('preset').value;model=Core.scenario(preset);index=preset==='surge'?5:preset==='wei'?2:3;inputValues();render();note('Scenario loaded.');});
  $('prev').addEventListener('click',()=>choose(index-1));$('next').addEventListener('click',()=>choose(index+1));
  ['empty','target','full'].forEach((k,j)=>$(k).addEventListener('click',()=>{
    remember();const v=String(usageGas(j===0?0:j===1 ? .5 : 1));$('used').value=v;edit('used',v);
  }));
  $('append').addEventListener('click',()=>{
    generation++;remember();model.blocks.push(String(parsed.blockLimit/2n));custom();choose(model.blocks.length-1);note('Target block added.');
  });
  $('remove').addEventListener('click',()=>{
    generation++;remember();model.blocks.splice(index,1);custom();choose(Math.min(index,model.blocks.length-1));note('Selected block removed.');
  });
  $('undo').addEventListener('click',()=>{
    if(!snapshot)return;
    generation++;({model,index,preset}=snapshot);snapshot=null;inputValues();render();note('Last step restored.');
  });
  function download(data,mime,filename){
    const url=URL.createObjectURL(new Blob([data],{type:mime})),a=document.createElement('a');
    a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  $('save').addEventListener('click',()=>{download(JSON.stringify(Core.normalize(model),null,2)+'\n','application/json','base-loom-scenario.json');note('Scenario downloaded.');});
  $('export').addEventListener('click',()=>{download(Core.trace(model),'text/csv;charset=utf-8','base-loom-trace.csv');note('Trace downloaded. Amounts are in whole wei.');});
  $('open').addEventListener('click',()=>$('file').click());
  $('file').addEventListener('change',async()=>{
    const file=$('file').files[0];$('file').value='';
    if(!file)return;
    const ticket=++generation;
    try{
      if(file.size>32*1024)throw new Error('Scenario file must be 32 KB or smaller.');
      let obj;
      try{obj=JSON.parse(await file.text());}catch{throw new Error('Scenario is not valid JSON.');}
      if(ticket!==generation)return;
      obj=Core.normalize(obj);remember();model=obj;index=0;custom();inputValues();render();note('Scenario opened.');
    }catch(err){if(ticket===generation)note(err.message+' The current scenario was not replaced.');}
  });
  $('trace').parentElement.addEventListener('toggle',()=>{if(rows.length)trace();});
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(chart).observe($('chart').parentElement);
  else window.addEventListener('resize',chart);
  inputValues();render();
})();
