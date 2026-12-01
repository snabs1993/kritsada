// Web speech on Safari (iPad): novelty voices (Albert, Bubbles…) are skipped for a well-known voice; when the chosen
// voice says nothing (not downloaded), the line is spoken again with the system voice and that voice is not used again.
// speechSynthesis is faked: Chromium has no Safari voices.
const HTML=require('path').resolve(__dirname,'../index.html'), APP=require('url').pathToFileURL(HTML).href;
const { chromium } = require('./pw');
(async()=>{
  const b=await chromium.launch(); const errs=[], bad=m=>errs.push(m); const logs={};
  for(const mode of ['works','silent']){
    const p=await b.newPage({viewport:{width:820,height:1180}}); p.on('pageerror',e=>errs.push(String(e)));
    await p.addInitScript(m=>{window.__log=[]; const V=[{name:'Albert',lang:'en-US',localService:true},{name:'Bubbles',lang:'en-US',localService:true},{name:'Samantha',lang:'en-US',localService:true},{name:'Daniel',lang:'en-GB',localService:true}];
      window.SpeechSynthesisUtterance=class{constructor(t){this.text=t; this.voice=null}}; const ss=window.speechSynthesis; let speaking=false;
      ss.getVoices=()=>V; Object.defineProperty(ss,'speaking',{get:()=>speaking}); Object.defineProperty(ss,'pending',{get:()=>false});
      ss.cancel=()=>{speaking=false}; ss.resume=()=>{};
      ss.speak=u=>{window.__log.push((u.voice?u.voice.name:'system')+':'+u.text); if(m==='silent'&&u.voice) return; speaking=true; setTimeout(()=>{u.onstart&&u.onstart()},20); setTimeout(()=>{speaking=false; u.onend&&u.onend()},300)};},mode);
    await p.goto(APP+'#lesson-u1'); await p.waitForTimeout(300);
    for(let i=0;i<2;i++){await p.locator('.say').first().click(); await p.waitForTimeout(1600)}
    logs[mode]=(await p.evaluate(()=>window.__log)).map(x=>x.split(':')[0]); await p.close();
  }
  console.log(JSON.stringify(logs));
  if(logs.works.join()!=='Samantha,Samantha') bad('voice choice: '+logs.works);
  if(logs.silent.join()!=='Samantha,system,system') bad('fallback: '+logs.silent);
  console.log('errors:',errs); await b.close();
})().catch(e=>{console.log('errors: [',String(e),']'); process.exit(1)});
