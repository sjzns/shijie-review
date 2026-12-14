/* Run against a generated HTML, using fresh offline browser profiles, never the student's saved state. */
const path=require('path'),fs=require('fs'),os=require('os'),{pathToFileURL}=require('url'),assert=require('node:assert/strict');
let pw;
for(const mod of ['playwright',path.join(process.cwd(),'node_modules/playwright'),path.join(os.homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')]){
 try{pw=require(mod);break}catch{}
}
if(!pw)throw new Error('请先安装 Node.js 的 playwright 及 Chromium。');
if(!process.argv[2])throw Error('node scripts/check.cjs WORK/index.html');
const file=path.resolve(process.argv[2]),dir=path.join(path.dirname(file),'qa');
fs.mkdirSync(dir,{recursive:true});
const chrome=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f=>fs.existsSync(f));
async function check(browser,width,height){
 const p=await browser.newPage({offline:true,locale:'zh-CN',viewport:{width,height},acceptDownloads:true});
 const errors=[],calls=[];const visible=sel=>p.locator(sel).first().isVisible();
 p.setDefaultTimeout(4200);
 p.on('pageerror',err=>errors.push(String(err)));p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 p.on('request',r=>{if(/^https?:/.test(r.url()))calls.push(r.url())});
 const click=async a=>p.locator(`[data-do="${a}"]`).first().click();
 const shot=async s=>p.screenshot({path:path.join(dir,`${width}-${s}.png`)});
 async function audit(tag){
   const z=await p.evaluate(async()=>{
     await document.fonts.ready;
     const imgs=Array.from(document.querySelectorAll('main img'));
     await Promise.allSettled(imgs.map(im=>im.decode()));
     return [document.documentElement.scrollWidth-innerWidth,document.querySelectorAll('.katex-error').length,imgs.filter(el=>!el.naturalWidth).length];
   });
   assert(z[0]<=1,`${tag} 页面溢出 ${z[0]}px`);assert.equal(z[1],0,tag+' 公式错误');assert.equal(z[2],0,tag+' 图片加载失败');
   assert.deepEqual(errors,[]);assert.deepEqual(calls,[]);
 }
 try{
   await p.goto(pathToFileURL(file).href);
   await audit('首页');
   const doc=await p.evaluate(()=>JSON.parse(document.getElementById('course-data').textContent));
   assert.equal(await p.locator('.course').count(),doc.courses.length);
   await shot('home');await click('plan');await p.fill('#days','3');await p.fill('#hours','4');
   assert.match(await p.innerText('#alloc'),/12 小时/);await click('apply');
   if(await p.locator('[data-do=core]').isEnabled()){await click('core');await audit('核心优先');await click('all')}
   const topic=doc.courses[0].topics[0];
   await click('search');await p.fill('#query',topic.title);await p.locator('#results button').first().click();
   await click('done');await click('home');await p.reload();
   assert.match(await p.innerText('.stats'),/1 \//);
   await click('theme');await audit('深色');await shot('dark');await click('theme');
   await click('backup');
   const next=p.waitForEvent('download');await click('export');const download=await next;
   const backup=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert(backup.state.done.includes(topic.id));
   await click('close');await p.locator('.course').first().click();await click('done');
   await click('backup');
   p.once('dialog',d=>d.accept());await p.setInputFiles('#restore',await download.path());
   await p.waitForSelector('.stats');assert.match(await p.innerText('.stats'),/1 \//);
   let counts={single:0,multi:0,blank:0,self:0},figures=0,wrong=false;
   async function fill(q,wrongAnswer=false){
     const el=p.locator(`[data-q="${q.id}"]`);
     if(q.options){
       let selected=q.type==='multi'?q.answer:[q.answer];
       if(wrongAnswer)selected=q.type==='multi'?[selected[0]]:[q.options.find(a=>a!==q.answer)];
       for(const s of selected)await el.locator('input').nth(q.options.indexOf(s)).check();
     }else await el.locator('textarea').fill(wrongAnswer?'__wrong__':q.type==='blank'?q.answer[0]:'写下我的推导过程');
     return el;
   }
   for(const [i,c] of doc.courses.entries()){
     await click('home');await p.locator('.course').nth(i).click();
     for(const [j,t] of c.topics.entries()){
       await p.locator('aside .chapter').nth(j).click();
       await audit(t.id);
       assert(await p.locator('aside .active').evaluate(el=>{
         const a=el.getBoundingClientRect(),c=el.parentElement.getBoundingClientRect();
         return a.left>=c.left-1&&a.right<=c.right+1;
       }),t.id+' 当前章节超出了目录可视区');
       if(i+j===0)await shot('lesson');
       if(t.figure){
          await p.locator(`[data-do="zoom"][data-id="${t.id}"]`).click();await click('size');await click('size');
          if(figures++<4)await shot('figure-'+t.id);
          await click('close');
       }
     }
     await click('cards');const before=await p.innerText('.flip');await click('flip');
     assert.notEqual(await p.innerText('.flip'),before);await click('known');await click('turn');
     await click('practice');await audit(c.id+' 练习');
     const items=c.topics.flatMap(t=>t.questions);
     if(!items.length){assert(await visible('.empty'));continue}
     for(const q of items){
       counts[q.type]++;
       if(!wrong&&q.type!=='self'){
         const bad=await fill(q,true);await bad.locator('[data-do=submit]').click();
         assert(await visible('.feedback .bad'));await click('wrong');assert(await visible('.item'));
         await click('retry');assert.equal(await p.locator('.feedback').count(),0);
         await click('mark');assert(await visible('.empty'));
         await click('home');await p.locator('.course').nth(i).click();await click('practice');wrong=true;
       }
       const el=await fill(q);await el.locator('[data-do=submit]').click();
       if(q.type==='self')await el.locator('[data-do=pass]').click();
       assert(await el.locator('.feedback .ok').isVisible(),q.id+' 正确作答未被识别');
       if(q.figure){await el.locator('[data-do=zoom]').click();await shot('figure-'+q.id);await click('close');figures++}
     }
     await audit(c.id+' 反馈');await click('exam');await click('grade');
     assert.equal(await p.locator('.feedback').count(),0,'未完成试卷不应交卷');
     const first=await fill(items[0]);
     const readDraft=()=>first.locator('form').evaluate(f=>new FormData(f).getAll('v'));
     const written=await readDraft();await p.reload();await p.locator('.course').nth(i).click();await click('exam');
     assert.deepEqual(await readDraft(),written,'刷新后自测草稿丢失');
     for(const q of items.slice(1))await fill(q);
     await click('grade');assert.equal(await p.locator('.feedback').count(),items.length);
     for(const q of items.filter(q=>q.type==='self'))await p.locator(`[data-q="${q.id}"] [data-do=pass]`).click();
     assert.match(await p.innerText('#summary'),new RegExp('正确 '+items.length+' / '+items.length));
     await audit(c.id+' 交卷');await click('restart');
     assert.equal(await p.locator('.feedback').count(),0);
   }
   await click('quick');await audit('速记表');await click('sources');await audit('资料索引');
   return {width,height,version:doc.version,counts,figures,wrong,errors,calls}
 }catch(e){await shot('failure');console.error(errors,calls);throw e}finally{await p.context().close()}
}
(async()=>{
 let b;try{
  b=await pw.chromium.launch({headless:true,executablePath:chrome});
  const results=[];
  for(const [w,h] of [[1366,880],[390,844],[320,700]]){
    const r=await check(b,w,h);console.log(r);results.push(r)
  }
  fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(results,null,2))
 }finally{if(b)await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
