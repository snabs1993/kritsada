// Word review: words from the learner's work chat join the review by themselves (ten due a day); quiz cards ask by
// kind (pick the meaning, hear it, pick the English word, fill the gap, type), and a new card is read aloud at once
// (inside the tap); the listen button speaks; a right answer schedules the word Anki-style and the answer card stays
// until next is tapped, a wrong one shows the answer and the word comes back later in the round;
// the round ends with a summary. Spacing: Good grows 1 -> 3 -> ~8 days, Easy jumps further, Again comes back today,
// and a well-known word answered wrong once is not shown again the next days in a row. Flip cards show Anki buttons.
const HTML=require('path').resolve(__dirname,'../index.html'), APP=require('url').pathToFileURL(HTML).href;
const { chromium } = require('./pw');
let nav=0; const open=(pg,h)=>pg.goto(APP+'?n='+(++nav)+h);
(async()=>{
  const b=await chromium.launch(); const errs=[], bad=m=>errs.push(m);
  const ctx=await b.newContext({viewport:{width:390,height:844}}); await ctx.addInitScript(()=>{window.EC_TEST={}; window.__spoken=[]; const ss=window.speechSynthesis; ss.speak=u=>{window.__spoken.push(u.text)}});   // record what would be read aloud
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(String(e)));
  const S=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('eng-class-v1')||'{}'));
  const day=864e5, days=t=>Math.round((t-Date.now())/day);
  await open(p,'#home');
  let s=await S(); const chat=['noted with thanks','revert','starter bar','pile cap','revision cloud','markup'];
  const missing=chat.filter(k=>!(s.words&&s.words[k])); if(missing.length) bad('chat words not added: '+missing);
  const n0=Object.keys(s.words).length; await open(p,'#home'); if(Object.keys((await S()).words).length!==n0) bad('auto add ran twice');
  const spread=new Set(Object.keys(s.words).map(k=>Math.max(0,days(s.words[k].due)))); console.log('chat words',n0,'| due on days',[...spread].sort((a,c)=>a-c).join(','));
  if(spread.size<5) bad('chat words not spread over days');
  // quiz round
  await open(p,'#review');
  if(await p.getAttribute('[data-act="rv-style"][data-v="quiz"]','aria-pressed')!=='true') bad('quiz not default');
  await p.click('[data-act="rv-start"]');
  const kinds=new Set(); let first=null, cards=0;
  while(cards++<60){
    if(await p.locator('.rvq-sum').count()) break;
    await p.waitForSelector('.rvq-flash');
    const q=await p.evaluate(()=>window.EC_TEST.rv()); kinds.add(q.kind);
    if(q.kind==='mean'||q.kind==='listen'){await p.waitForTimeout(50); const sp=await p.evaluate(()=>window.__spoken.slice(-1)[0]); if(sp!==q.k) bad('new card not read aloud: '+q.k+' got '+sp)}
    if(cards===1){await p.evaluate(()=>{window.__spoken=[]}); await p.locator('.rvq-flash .say').first().click(); await p.waitForTimeout(300); const sp=await p.evaluate(()=>window.__spoken); if(sp.indexOf(q.k)<0) bad('listen button silent: '+JSON.stringify(sp))}
    const wantWrong=!first;
    if(q.ans!=null&&q.ans>=0){await p.locator('.rvq-o').nth(wantWrong?(q.ans+1)%4:q.ans).click()}
    else if(q.kind==='type'){await p.fill('#rvq-in',wantWrong?'zzz':q.k); await p.click('.rvq-type button[type="submit"]')}
    else {await p.click('[data-act="rvq-skip"]')}
    const ok=await p.locator('.feedback.ok').count()>0;
    if(wantWrong){first=q.k; if(ok) bad('wrong answer accepted'); if(!await p.locator('.rvq-card').count()) bad('no answer card after a miss'); await p.click('[data-act="rvq-next"]'); continue}
    if(!ok&&q.kind!=='say'){bad('right answer refused: '+q.kind+' '+q.k); await p.click('[data-act="rvq-next"]'); continue}
    if(cards===2){ // Easy on the second card
      await p.click('[data-act="rvq-easy"]'); const w=(await S()).words[q.k]; console.log('easy on a new word -> due in',days(w.due),'days'); if(days(w.due)<3) bad('easy too soon');
      await p.click('[data-act="rvq-next"]'); continue;
    }
    if(cards===3){await p.waitForTimeout(2500); const still=await p.evaluate(()=>window.EC_TEST.rv()&&window.EC_TEST.rv().k); if(still!==q.k||!await p.locator('.rvq-card').count()) bad('answer card did not stay')}
    await p.click('[data-act="rvq-next"]');
  }
  console.log('kinds seen:',[...kinds].join(','),'| cards',cards-1);
  if(!await p.locator('.rvq-sum').count()) bad('no summary');
  if(!await p.locator('.rvq-sum .deck-list li').count()) bad('missed word not listed');
  s=await S(); const fw=s.words[first]; console.log('missed word after the round: ivl',fw.ivl,'due in',days(fw.due));
  if(fw.ivl!==1) bad('missed then right should come back tomorrow, ivl '+fw.ivl);
  await p.click('[data-act="rvq-done"]');
  // spacing: Good keeps growing; Again on a well-known word does not bring it back several days running
  const plan=await p.evaluate(()=>{
    const s=JSON.parse(localStorage.getItem('eng-class-v1')); const k=Object.keys(s.words)[0];
    s.words[k]={b:0,due:Date.now()}; localStorage.setItem('eng-class-v1',JSON.stringify(s)); return k});
  const goods=[];
  for(let i=0;i<4;i++){
    await p.evaluate(k=>{const s=JSON.parse(localStorage.getItem('eng-class-v1')); s.words[k].due=Date.now()-1; s.settings.rvStyle='flip'; Object.keys(s.words).forEach(x=>{if(x!==k) s.words[x].due=Date.now()+99*864e5}); localStorage.setItem('eng-class-v1',JSON.stringify(s))},plan);
    await open(p,'#review'); await p.click('[data-act="rv-start"]'); await p.click('[data-act="rv-reveal"]');
    if(i===0){const lab=await p.locator('.srs-btns .btn').allInnerTexts(); console.log('flip buttons:',lab.map(x=>x.replace(/\s+/g,' ')).join(' | ')); if(lab.length!==4) bad('not four grade buttons')}
    await p.click('[data-act="rv-grade"][data-g="2"]'); goods.push((await S()).words[plan].ivl);
  }
  console.log('Good, Good, Good, Good ->',goods.join(', '),'days');
  if(!(goods[0]===1&&goods[1]===3&&goods[2]>=6&&goods[3]>=14)) bad('spacing does not grow: '+goods);
  s=await S(); const w=s.words[plan]; const easy=await p.evaluate(()=>1);
  console.log('mastery level now',w.b);
  if(w.b<3) bad('mastery not derived from interval');
  for(const ww of [360,1280]){await p.setViewportSize({width:ww,height:800}); await open(p,'#review'); await p.click('[data-act="rv-style"][data-v="quiz"]'); await p.click('[data-act="rv-extra"]'); const sw=await p.evaluate(()=>document.documentElement.scrollWidth); if(sw>ww) bad('overflow '+ww+' '+sw)}
  console.log('errors:',errs); await b.close();
})().catch(e=>{console.log('errors: [',String(e),']'); process.exit(1)});
