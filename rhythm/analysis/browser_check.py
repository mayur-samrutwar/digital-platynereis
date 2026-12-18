from pathlib import Path

p = Path(__file__).resolve().parents[1]
html = (
    p / ("Platynereis-v" + (p.parent / "VERSION").read_text().strip() + ".html")
).read_text()
body = """
<script>
cancelAnimationFrame(frame);
try{
 let checks=0;
 function ok(val,msg){if(!val)throw Error(msg);checks++}
 ok(document.documentElement.scrollWidth<=innerWidth,'horizontal overflow');
 ok(mode==='both'&&lens.cloud.length===1627,'overlay');
 advance(196);render();
 const u=brain.x;
 ok(Number.isFinite(u)&&u!==0,'motor motion');
 el('play').click();ok(!running,'pause');
 el('supply').click();ok(!brain.cfg.feed,'off');el('supply').click();ok(brain.cfg.feed,'on');
 el('reset').click();advance(196);ok(brain.x===u,'reproduction');
 for(const name of ['blocked','locked','quiet','depleted','reserve','minis','open']){
   el('condition').value=name;el('condition').onchange();
   ok(brain.ms===0&&brain.x===0,'reset');advance(120);
   if(['locked','quiet','depleted'].includes(name))ok(brain.x===0,'no movement');
   if(['open','blocked','reserve'].includes(name))ok(brain.x!==0,'motors');
   if(name==='minis')ok(brain.report().releases>0,'miniature release');
   if(name==='depleted')ok(brain.report().meanATP===0,'no fuel');
 }
 view('neural');pin(brain.neurons[0]);ok(!el('pin').hidden,'pin');
 el('pin').click();ok(selected===mc,'clear');
 el('wide').click();el('wide').click();
 el('about').click();ok(panel==='notes','about');el('close').click();
 el('inspect').click();ok(panel==='signals','panel');el('close').click();ok(!panel,'close');
 el('seed').value='2';el('seed').onchange();ok(brain.cfg.seed===2,'seed');
 view('body');ok(lens.opt.mode==='body','body');
 view('both');render();
 el('inspect').click();
 for (const current of ['density','ratio','strong','base']){
   el('currents').value=current;el('currents').onchange();advance(24);render();
   ok((brain.cfg.currents===7)===(current!=='base'),'currents');
   if(current==='strong')ok(brain.cfg.factor===2,'factor');
 }
 for(const name of ['partialA','partialB','partialC']){
   el('currents').value=name;el('currents').onchange();advance(20);render();
   const [a,b,c]=brain.intrinsic.ids;
   ok(brain.intrinsic.gP[b]===0&&brain.intrinsic.gH[a]===0&&brain.intrinsic.gCa[b]>0,'partial evidence mask');
   ok((brain.intrinsic.gH[b]>0)===(name==='partialB')&&(brain.intrinsic.gCa[c]>0)===(name!=='partialC'),'partial evidence selection');
 }
 el('currents').value='base';el('currents').onchange();advance(10);
 for (let k=0;k<5;k++){el('watch'+k).click();ok(selected===watch[k]&&Number.isFinite(vTrace[(index+capacity-1)%capacity]),'voltage');}
 ok(brain.bandCells.mask[selected]&&Math.abs(vTrace[(index+capacity-1)%capacity]+70.45)<.01,'ciliated cell');
 ok(Math.abs(aTrace[(index+capacity-1)%capacity]-brain.report().meanATP)<1e-7,'ATP mean');
 ok(el('drawer').scrollWidth<=el('drawer').clientWidth,'panel width');
 for (const name of ['antagonist','silentMC']){el('condition').value=name;el('condition').onchange();ok(brain.cfg.miniHz>0&&(brain.cfg.blockAch||brain.cfg.silenceMC),'intervention');}
 el('resultsLink').click();ok(panel==='notes'&&document.querySelectorAll('#notes polyline').length===8,'figures');
 const t0=brain.ms;
 el('inspectTime').value=60;el('inspectTime').oninput();
 ok(brain.ms===t0&&document.querySelectorAll('#snapshot td').length===9,'saved results separate');
 ok(document.querySelector('#snapshot td').textContent==='38.22','K in completed trial');
 el('return').click();ok(panel==='signals','back');el('close').click();
 for(const modeName of Object.keys(JSON.parse(el('ionPlans').textContent))){
   el('ionMode').value=modeName;el('ionMode').onchange();advance(64);render();
   ok(brain.ions.error()<1e-10,'mass accounting');
   ok(brain.ions.bulk.k!==((brain.ions.cfg.initial!=='previous')?10:18.6),'mobile bulk');
   if(modeName.endsWith('NoPump')||modeName==='pumpOff')ok(brain.report().pumpATP===0,'pump off');
 }
 ok(historyRows[0].split(',').length===historyRows[1].split(',').length,'export');
 el('middle').value='atp';el('middle').onchange();el('rightTrace').value='x';el('rightTrace').onchange();
 ok(+el('aRead').textContent===+brain.report().meanATP.toFixed(3),'ATP graph');
 el('ionMode').value='annelid';el('catch').checked=true;el('condition').value='open';el('currents').value='strong';el('currents').onchange();
 advance(420);render();
 ok(brain.report().spikes>0&&brain.spikes[selected]>0,'spike focus');
 ok(!running&&Math.max(...vTrace)>-10,'spike record');
 document.querySelector('h1').innerText=checks+' checks passed';
}catch(err){document.body.style='white-space:pre-wrap';document.body.textContent=err.stack;}
</script>
"""
(p / "check.html").write_text(html.replace("</body>", body + "</body>"))

for name, body in [
    ("paceshot", 'inspect("signals");el("watch0").click();'),
    ("pacemobile", 'inspect("signals");'),
    ("pacenotes", 'inspect("notes");'),
    ("paceabout", 'inspect("notes");el("drawer").scrollTop=532;'),
]:
    h = (
        "<script>cancelAnimationFrame(frame);advance(340);"
        + body
        + "render();</script>"
    )
    (p / (name + ".html")).write_text(html.replace("</body>", h + "</body>"))
