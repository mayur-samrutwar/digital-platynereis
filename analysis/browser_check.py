from pathlib import Path

s = Path("Swimming-Lab.html").read_text()
qa = """
<script>
cancelAnimationFrame(aFrame);
try{
 let count=0;
 const ck=(cond,name)=>{if(!cond)throw Error(name);count++};
 ck(run&&pose.speed>240,'autonomous startup');
 el('play').click();ck(!run,'pause');
 el('play').click();ck(run,'play');
 el('inspect').click();ck(panel==='signals'&&el('traces').childElementCount===9,'traces');
 traces[0].item.click();ck(lens.opt.members.size===31&&lens.opt.mode==='both','highlight mechanoreceptors');
 traces[2].item.click();ck(lens.opt.members.size===22,'highlight photoreceptors');
 el('pin').click();ck(!lens.opt.members,'clear circuit');mode('body');
 el('level').value='130';el('level').oninput();
 el('head').click();renderStep(130);ck(pose.lift>.45&&pose.speed<45,'startle');
 renderStep(2300);ck(pose.speed>229,'resumed swimming');
 show('signals');el('condition').value='noTouch';el('condition').onchange();
 el('tail').click();renderStep(130);ck(pose.lift<.03,'blocked pulse');
 reset();el('level').value=100;el('level').oninput();renderStep(500);
 const startAngle=pose.angle;
 el('right').click();renderStep(420);ck(world.field.lamp&&pose.angle-startAngle>.22,'steering');
 el('clear').click();ck(!world.field.lamp,'light removal');
 el('wide').click();ck(lens.opt.wide,'overview');el('wide').click();
 el('plus').click();ck(lens.opt.zoom>1,'closer');el('minus').click();
 document.querySelector('[data-view=neural]').click();
 ck(lens.cloud.length===1627&&lens.opt.mode==='neural','all neurons');
 let first=lens.cloud[0];showTip(first.sx,first.sy);ck(!el('tip').hidden,'hover');
 document.querySelector('[data-view=both]').click();ck(lens.opt.mode==='both','overlay');
 const m=lens.fromScreen(...lens.position(30,55));ck(Math.abs(m[0]-30)+Math.abs(m[1]-55)<.01,'camera');
 el('about').click();ck(panel==='notes','methods');el('close').click();
 for(const opt of el('condition').options){
   el('condition').value=opt.value;el('condition').onchange();renderStep(20);ck(net.mode===opt.value&&Number.isFinite(pose.speed),'condition '+opt.value)
 }
 el('condition').value='cut';el('condition').onchange();renderStep(2000);
 ck(pose.speed<.05,'disconnected');
 el('reset').click();renderStep(250);ck(net.mode==='intact'&&pose.speed>210&&world.field.lamp===null,'reset');
 const time=performance.now();for(let k=0;k<10;k++){renderStep(18);water.getContext('2d').getImageData(0,0,1,1)}
 document.querySelector('h1').textContent=count+' checks passed · '+Math.round((performance.now()-time)/10)+' ms';
}catch(e){document.body.style='white-space:pre-wrap;display:block';document.body.textContent=e.stack}
</script>
"""
Path("check.html").write_text(s.replace("</body>", qa + "</body>"))
