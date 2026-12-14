(()=>{
'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const main=$('main'),modal=$('dialog'),panel=$('#panel'),data=JSON.parse($('#course-data').textContent);
const I=ART.icon,esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const by=(xs,id)=>xs.find(x=>x.id===id),key='shijie:'+data.id+':'+data.version;
const all=data.courses.flatMap(c=>c.topics),qs=all.flatMap(t=>t.questions);
const examKey=()=>current.id+'/'+state.level;
const store=()=>({level:'all',done:[],wrong:[],answers:{},last:'',days:7,hours:2,dark:false,known:[],exams:{},drafts:{}});
let state=store(),storage=true,toastTimer;
const includesAll=(xs,items)=>Array.isArray(xs)&&xs.every(id=>by(items,id))&&new Set(xs).size===xs.length;
function validate(s){
 if(!s||!['core','all'].includes(s.level)||typeof s.dark!=='boolean'||!includesAll(s.done,all)||!includesAll(s.known,all)||!includesAll(s.wrong,qs)||
 !Number.isInteger(s.days)||s.days<1||s.days>365||!Number.isFinite(s.hours)||s.hours<.5||s.hours>24||
 (s.last!==''&&!by(all,s.last)))throw Error('无效的进度记录');
 const object=v=>v&&typeof v==='object'&&!Array.isArray(v);
 const check=(answers,group)=>{
   if(!object(answers))throw Error('答案记录无效');
   for(const [id,a] of Object.entries(answers)){
     const q=by(group,id);if(!q||!object(a)||![true,false,null].includes(a.ok)||typeof a.value!=='string'||a.value.length>8000)throw Error('题目记录无效');
   }
 };
 check(s.answers,qs);
 if(!object(s.exams)||!object(s.drafts))throw Error('自测记录无效');
 for(const map of [s.exams,s.drafts])for(const [id,e] of Object.entries(map)){
   const [cid,level,...rest]=id.split('/'),c=by(data.courses,cid);
   if(!c||!['core','all'].includes(level)||rest.length)throw Error('课程记录无效');
   const list=c.topics.filter(t=>level==='all'||t.core).flatMap(t=>t.questions);
   check(e,list)
 }
 if(s.level==='core'&&!all.some(t=>t.core))throw Error('复习范围无效');
 return s;
}
try{const raw=localStorage.getItem(key);if(raw)state=validate(JSON.parse(raw))}catch{storage=false}
function save(){try{localStorage.setItem(key,JSON.stringify(state));storage=true}catch{storage=false;notice('浏览器无法保存，请导出进度')}}
function notice(t){const n=$('#notice');n.textContent=t;n.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>n.hidden=true,2900)}
const nav={home:['home','学习首页'],wrong:['bookmark','错题本'],quick:['stack','速记表'],sources:['folder','资料索引']};
const tabs={read:'章节精讲',practice:'练习',cards:'记忆卡',exam:'自测'};
const topics=c=>c.topics.filter(t=>state.level==='all'||t.core);
const active=()=>data.courses.flatMap(topics);
const owner=t=>data.courses.find(c=>c.topics.includes(t));
const parent=q=>all.find(t=>t.questions.includes(q));
const focusTopic=()=>active().find(t=>t.id===state.last&&!state.done.includes(t.id))||active().find(t=>!state.done.includes(t.id))||active()[0];
const completed=ts=>ts.filter(t=>state.done.includes(t.id)).length;
const pc=ts=>ts.length?Math.round(completed(ts)/ts.length*100):0;
const meter=ts=>`<div class="meter"><i style="width:${pc(ts)}%"></i></div>`;
const button=(a,s,cls='plain',extra='')=>`<button class="${cls}" data-do="${a}" ${extra}>${s}</button>`;
const idbtn=(a,id,s,cl)=>button(a,s,cl,`data-id="${id}"`);
const label=(s,a)=>button(a,I(s),'icon',`aria-label="${({theme:'切换明暗',search:'搜索',backup:'进度备份',close:'关闭'})[a]}"`);
let view='home',tab='read',current,topic,flipped=false,trial={},showTrial=false;
function math(el){
 renderMathInElement(el,{throwOnError:false,trust:false,strict:'ignore',maxExpand:500,maxSize:12,ignoredClasses:['no-math'],delimiters:[
 {left:'$$',right:'$$',display:true},{left:'$',right:'$',display:false},{left:'\\(',right:'\\)',display:false},{left:'\\[',right:'\\]',display:true}]});
}
function header(){
 document.body.classList.toggle('dark',state.dark);
 $('header').innerHTML=`<div class="bar wrap">${button('home',$('#logo').innerHTML+'拾阶自习室','brand')}<nav>${Object.entries(nav).map(([k,[ic,name]])=>button(k,I(ic)+name+(k==='wrong'&&state.wrong.length?`<b>${state.wrong.length}</b>`:''),'',view===k?'aria-current="page"':'')).join('')}</nav>
 <div class="tools">${label('search','search')}${label(state.dark?'sun':'moon','theme')}${label('settings','backup')}</div></div>`;
}
function levels(){return `<div class="levels">${['core','all'].map(k=>button(k,I(k==='core'?'leaf':'mount')+(k==='core'?'核心优先':'完整复习'),'','aria-pressed="'+(state.level===k)+'"'+(k==='core'&&!all.some(t=>t.core)?' disabled':''))).join('')}</div>`}
function headings(s,p,action=''){return `<div class="between heading"><div><h1>${esc(s)}</h1><div class="muted">${esc(p)}</div></div>${action}</div>`}
function home(){
 const ts=active(),t=focusTopic(),p=pc(ts);
 return headings(data.title,`${data.courses.length} 门课程 · ${ts.length} 个考点 · ${ts.reduce((n,t)=>n+t.questions.length,0)} 道练习`,levels())+
 `<div class="dash"><section class="hero">${ART.scene}<div class="herotxt">
 <div class="line">${I('flag')} ${p===100?'回顾已学':state.last?'接着学':'从这里开始'}　·　${esc(owner(t).title)}</div><h2>${esc(t.title)}</h2><div>${esc(t.chapter)} · 约 ${t.minutes} 分钟</div>
 ${idbtn('topic',t.id,(state.last?'继续学习':'开始学习')+I('arrow'),'start')}</div></section>
 <section class="box pad stats"><div class="between"><h2>学习进度</h2>${button('plan',I('sliders')+'调整计划','link')}</div>
 <div class="row"><div class="ring" style="--pct:${p}%"><strong>${p}%</strong></div>
 <div><b>${completed(ts)} / ${ts.length}</b> 个考点已掌握<br><b>${state.wrong.length}</b> 道错题待回看</div></div>
 <div class="muted">${I('calendar')} ${state.days} 天 · 每天 ${state.hours} 小时　共 ${state.days*state.hours} 小时</div></section></div>
 <div class="heading between"><h2>我的课程</h2><span class="muted">${state.level==='core'?'优先学习核心考点':'含全部已复核考点'}</span></div>
 <div class="grid">${data.courses.map((c,i)=>{
 const a=topics(c);return idbtn('course',c.id,`<span class="row"><span class="symbol" style="--h:${[157,213,32,265,190,5][i%6]}">${I(['book','stack','leaf','flag','mount','folder'][i%6],26)}</span><span class="grow"><strong>${esc(c.title)}</strong><small>${a.length?`${a.length} 个考点 · ${a.flatMap(t=>t.questions).length} 道练习`:'打开完整复习'}</small></span>${I('diag')}</span><span class="between"><small>已掌握 ${completed(a)} / ${a.length}</small><small>${pc(a)}%</small></span>${meter(a)}`,'box pad course')
 }).join('')}</div>`
}
function cited(a){return `<details class="evidence no-math"><summary>${I('book',15)} 查看依据 · ${a.refs.length} 处</summary>${a.refs.map(s=>`<p>${esc(s)}</p>`).join('')}</details>`}
function figure(a){const f=a.figure;if(!f)return '';
 return `<figure><button data-do="zoom" data-id="${a.id}" aria-label="放大图形"><img src="${f.url}" alt="${esc(f.caption)}"></button><figcaption>${esc(f.caption)}　·　点图放大</figcaption></figure>`}
const toggle=(xs,id,on)=>on?[...new Set([...xs,id])]:xs.filter(x=>x!==id);
const plain=s=>`<div class="prose">${esc(s)}</div>`;
function reading(ts){
 const done=state.done.includes(topic.id),n=ts.indexOf(topic),q=topic.questions;
 return `<div class="layout"><aside class="box pad"><h3>考点地图</h3>${ts.map((t,i)=>idbtn('topic',t.id,`<small>${state.done.includes(t.id)?'✓':String(i+1).padStart(2,'0')}</small>${esc(t.title)}`,'chapter'+(topic===t?' active':''))).join('')}</aside>
 <section class="content"><article class="box pad"><div class="between"><small>${esc(topic.chapter)} · ${topic.minutes} 分钟</small>${button('done',I('check')+(done?'已掌握':'标为掌握'),done?'primary':'chip')}</div>
 <h2>${esc(topic.title)}</h2><div class="callout">${esc(topic.summary)}</div>${plain(topic.body)}${figure(topic)}${cited(topic)}</article>
 ${q.length?`<h3>随堂练习</h3>${q.map(x=>question(x)).join('')}`:''}
 <div class="between">${n?idbtn('topic',ts[n-1].id,'上一考点','chip'):button('home','返回首页','chip')}${ts[n+1]?idbtn('topic',ts[n+1].id,'下一考点 '+I('next'),'primary'):button('cards','复习记忆卡','primary')}</div></section></div>`
}
function card(ts){
 let n=ts.indexOf(topic);
 return `<div class="cards"><div class="between"><strong>${esc(topic.chapter)}</strong><small>${n+1} / ${ts.length}</small></div>
 ${button('flip',`<small>${flipped?'答案 · 点击返回':'先回忆，再点击翻面'}</small><strong>${esc(flipped?topic.summary:topic.title)}</strong>${I('swap',23)}`,'box flip')}
 <div class="between">${idbtn('turn',ts[(n+ts.length-1)%ts.length].id,'上一张','chip')}${button('known',state.known.includes(topic.id)?'已记住':'标为记住','primary')}${idbtn('turn',ts[(n+1)%ts.length].id,'下一张','chip')}</div></div>`
}
function question(q,exam=false,i=0){
 const a=exam?(showTrial?trial[q.id]:null):state.answers[q.id], saved=state.wrong.includes(q.id),opts=q.options;
 const draft=exam&&!showTrial?state.drafts[examKey()]?.[q.id]:null;
 const value=a?.value??draft?.value??'';
 const input=opts?`<div class="options">${opts.map((s,n)=>{
 let chosen=value.split(',').includes(String(n));
 const right=q.type==='multi'?q.answer.includes(s):s===q.answer;
 return `<label class="option ${a?(right?'yes':chosen?'no':''):''}"><input name="v" type="${q.type==='multi'?'checkbox':'radio'}" value="${n}" ${chosen?'checked':''} ${a?'disabled':''}><span>${String.fromCharCode(65+n)}. ${esc(s)}</span>${a&&right?I('check'):''}</label>`
 }).join('')}</div>`:`<textarea rows="${q.type==='self'?4:2}" aria-label="填写答案" maxlength="6000" name="v" placeholder="${q.type==='self'?'先写下你的思路':'输入答案'}" ${a?'readonly':''}>${esc(value)}</textarea>`;
 let keytext=q.type==='multi'?q.answer.join('、'):q.type==='blank'?q.answer[0]:q.answer;
 const manual=q.type==='self'||(q.type==='blank'&&a?.ok!==true);
 const feedback=!a?'':`<div class="feedback"><strong class="${a.ok===true?'ok':a.ok===false?'bad':''}">${a.ok===null?'待自评':a.ok?'回答正确':q.type==='blank'?'与收录写法不一致':'回答错误'}</strong>
 <div>参考答案　<b>${esc(keytext)}</b></div>${plain(q.solution)}${cited(q)}
 ${manual?`<div class="row">${button('pass','自评正确','chip')}${button('miss','需要重做','chip')}</div>`:''}</div>`;
 return `<article class="box pad item" data-q="${q.id}" data-test="${exam?1:0}"><div class="between"><small>${i?i+'　':''}${({single:'单选',multi:'多选',blank:'填空',self:'综合 · 对照自评'})[q.type]}</small>${exam?'':button('mark',saved?'移出错题本':'+ 加入错题本','link')}</div>
 ${plain(q.prompt)}${figure(q)}<form>${input}</form>${feedback}
 ${exam?'':button(a?'retry':'submit',a?'重做':'提交答案',a?'chip':'primary')}</article>`
}
function course(){
 const ts=topics(current),list=ts.flatMap(t=>t.questions);
 let s=headings(current.title,`${completed(ts)} / ${ts.length} 个考点已掌握 · ${list.length} 道练习`,levels())+
 `<div class="tabs">${Object.entries(tabs).map(([k,title])=>button(k,title,'',`aria-pressed="${tab===k}"`)).join('')}</div>`;
 if(tab==='read')return s+reading(ts);
 if(tab==='cards')return s+card(ts);
 if(!list.length)return s+empty('这个范围暂无已核实的练习，先用记忆卡回顾。');
 const exam=tab==='exam',a=Object.values(trial);
 if(exam)s+=`<section id="summary" class="box pad between"><div><h3>${showTrial?`正确 ${a.filter(i=>i.ok).length} / ${list.length}　待自评 ${a.filter(i=>i.ok===null).length}`:'章节自测'}</h3><small>${showTrial?'按题数统计 · 仅供自测':'全部答完后交卷，综合题对照要点自评。草稿随输入自动保存在当前浏览器。'}</small></div>${showTrial?button('restart','重新自测','chip'):button('grade','提交自测','primary')}</section>`;
 return s+list.map((q,i)=>question(q,exam,i+1)).join('')+(exam&&!showTrial?button('grade','提交自测','primary'):'')
}
const empty=s=>`<div class="box pad empty">${I('bookmark',34)}<h3>${s}</h3>${button('home','返回首页','chip')}</div>`;
function other(){
 if(view==='wrong'){
   const items=qs.filter(q=>state.wrong.includes(q.id));
   return headings('错题本',`${items.length} 道题 · 重做时隐藏上一次答案，掌握后可手动移出。`)+(items.length?items.map((q,i)=>question(q,false,i+1)).join(''):empty('暂时没有错题'))
 }
 if(view==='quick')return headings('考前速记表','选中考点可返回精讲',button('print','打印 / PDF','chip'))+data.courses.map(c=>`<section class="box pad"><h2>${esc(c.title)}</h2>${c.topics.map(t=>`<div class="pair">${idbtn('topic',t.id,esc(t.title),'link')}${plain(t.summary)}</div>`).join('')}</section>`).join('');
 return headings('资料索引','按课程查出处。页号从文件第一页算起，网页不包含原始文档。')+data.courses.map(c=>`<section class="box pad"><h2>${esc(c.title)}</h2>${c.topics.map(t=>`<div class="pair">${idbtn('topic',t.id,esc(t.title),'link')}<div class="muted no-math">${[...new Set([t,...t.questions].flatMap(a=>a.refs))].map(esc).join('　/　')}</div></div>`).join('')}</section>`).join('')
}
function render(reset=true){
 const y=scrollY;
 header();main.className='wrap';
 main.innerHTML=(view==='home'?home():view==='course'?course():other())+
 `<footer>${storage?'记录保存在当前浏览器':'浏览器存储不可用，离开前请导出'}　${button('backup','备份与恢复','link')}</footer>`;
 math(main);
 const list=$('aside'),selected=$('aside .active');
 if(selected){
   const a=list.getBoundingClientRect(),b=selected.getBoundingClientRect();
   if(list.scrollWidth>list.clientWidth)list.scrollLeft=b.left-a.left-(a.width-b.width)/2;
   if(list.scrollHeight>list.clientHeight)list.scrollTop=b.top-a.top-(a.height-b.height)/2;
 }
 if(reset){scrollTo(0,0);main.focus({preventScroll:true})}else scrollTo(0,y)
}
function popup(title,body){
 panel.innerHTML=`<div class="between"><h2>${title}</h2>${label('close','close')}</div>${body}`;
 if(!modal.open)modal.showModal();
}
function plan(){
 popup('调整计划',`<div class="fields"><label>剩余天数<input id="days" type="number" min="1" max="365" required value="${state.days}"></label><label>每天学习时长（小时）<input id="hours" type="number" min=".5" max="24" step=".5" required value="${state.hours}"></label></div><div id="alloc"></div>${button('apply','保存计划','primary')}`);
 const recalc=()=>{
  const valid=$('#days').checkValidity()&&$('#hours').checkValidity();
  $('[data-do=apply]').disabled=!valid;
  const min=+$('#days').value*+$('#hours').value*60,weight=c=>topics(c).reduce((n,t)=>n+t.minutes,0),total=data.courses.reduce((n,c)=>n+weight(c),0);
  let allocated=0,cumulative=0;
  $('#alloc').innerHTML=valid?`<div class="callout">可用 ${min/60} 小时 · 按各科预计时长分配</div>`+data.courses.filter(weight).map(c=>{
    cumulative+=weight(c);
    let n=Math.round(min*cumulative/total)-allocated;allocated+=n;
    return `<div class="pair"><b>${esc(c.title)}</b><span>${Math.floor(n/60)} 小时 ${n%60} 分</span></div>`}).join(''):'请输入有效的天数和时长';
 };
 $('#days').oninput=$('#hours').oninput=recalc;recalc();
}
function search(){
 popup('搜索考点与题目','<input type="search" aria-label="搜索考点" placeholder="输入考点、题干或课程名" id="query"><div id="results"></div>');
 const e=$('#query');e.focus();e.oninput=()=>{
   const s=e.value.toLowerCase().trim(),items=all.filter(t=>[owner(t).title,t.title,t.chapter,t.summary,t.body,...t.questions.map(q=>q.prompt)].join(' ').toLowerCase().includes(s));
   $('#results').innerHTML=items.slice(0,60).map(t=>idbtn('topic',t.id,`<small>${esc(owner(t).title)}</small> ${esc(t.title)}`,'chapter')).join('')||'<p>没有匹配的内容</p>';math($('#results'));
 };e.oninput()
}
function evaluate(el){
 const q=by(qs,el.dataset.q),values=new FormData(el.querySelector('form')).getAll('v');
 if(!values.length||!values[0].trim()){notice('请先填写这道题');el.querySelector('input,textarea').focus();return null}
 const value=values.join(',').trim();
 const actual=values.map(i=>q.options?.[i]);
 const ok=q.type==='self'?null:q.type==='single'?actual[0]===q.answer:q.type==='multi'?actual.length===q.answer.length&&actual.every(s=>q.answer.includes(s)):q.answer.some(s=>s.trim()===value);
 return {value,ok}
}
function record(q,a,exam){
 if(exam){trial[q.id]=a;state.exams[examKey()]=trial}else state.answers[q.id]=a;
 if(a.ok===false)state.wrong=toggle(state.wrong,q.id,true);
}
function openCourse(c,t){
 if(!topics(c).length||t&&!topics(c).includes(t))state.level='all';
 current=c;topic=t||topics(c).find(x=>!state.done.includes(x.id))||topics(c)[0];state.last=topic.id;view='course';tab='read';flipped=false;
}
function beginExam(){
 trial=state.exams[examKey()]||{};
 const list=topics(current).flatMap(t=>t.questions);
 showTrial=list.length>0&&list.length===Object.keys(trial).length&&list.every(q=>trial[q.id]);
 if(!showTrial)trial={}
}
function change(b){
 const a=b.dataset.do,id=b.dataset.id,el=b.closest('[data-q]'),q=el&&by(qs,el.dataset.q),exam=el?.dataset.test==='1';
 let reset=true;
 if(a==='close')return modal.close();
 if(a==='search')return search();
 if(a==='plan')return plan();
 if(a==='print')return print();
 if(a==='zoom'){
  const f=(by(all,id)||by(qs,id)).figure;
  popup('图形详情',`<div class="zoom"><img src="${f.url}" alt="${esc(f.caption)}"></div><p>${esc(f.caption)}</p>${button('size','切换原图大小','chip')}`);return
 }
 if(a==='size')return $('.zoom').classList.toggle('large');
 if(a==='backup')return popup('学习记录',`<p>仅保存在当前浏览器，换设备前请先导出。导入会覆盖本版本记录。</p><div class="row">${button('export','导出进度','primary')}${button('import','导入进度','chip')}</div>`);
 if(a==='export'){
   const a=document.createElement('a');a.download='拾阶-'+data.id+'-进度.json';
   a.href=URL.createObjectURL(new Blob([JSON.stringify({key,state})],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1200);return
 }
 if(a==='import')return $('#restore').click();
 if(a==='theme'){state.dark=!state.dark;save();header();return}
 if(modal.open)modal.close();
 $('#notice').hidden=true;
 if(Object.hasOwn(nav,a))view=a;
 else if(a==='apply'){state.days=+$('#days').value;state.hours=+$('#hours').value;reset=false}
 else if(a==='core'||a==='all'){
   state.level=a;
   if(view==='course'){if(!topics(current).length)view='home';else if(!topics(current).includes(topic))topic=topics(current)[0];if(tab==='exam')beginExam()}flipped=false
 }else if(a==='topic'){const t=by(all,id);openCourse(owner(t),t)}
 else if(a==='course')openCourse(by(data.courses,id));
 else if(Object.hasOwn(tabs,a)){tab=a;flipped=false;if(tab==='exam')beginExam()}
 else if(a==='turn'){topic=by(all,id);state.last=id;flipped=false;reset=false}
 else if(a==='flip'){flipped=!flipped;reset=false}
 else if(a==='known'||a==='done'){state[a]=toggle(state[a],topic.id,!state[a].includes(topic.id));reset=false}
 else if(a==='grade'){
   const graded={};
   for(const e of $$('.item')){const v=evaluate(e);if(!v)return;graded[e.dataset.q]=v}
   delete state.drafts[examKey()];trial=graded;showTrial=true;for(const [k,r] of Object.entries(graded))record(by(qs,k),r,true)
 }else if(a==='restart'){trial={};delete state.exams[examKey()];showTrial=false}
 else if(q){
   reset=false;
   if(a==='mark')state.wrong=toggle(state.wrong,q.id,!state.wrong.includes(q.id));
   if(a==='retry')delete state.answers[q.id];
   if(a==='submit'){const v=evaluate(el);if(!v)return;record(q,v,false)}
   if(a==='pass'||a==='miss'){const v=(exam?trial:state.answers)[q.id];record(q,{...v,ok:a==='pass'},exam)}
   if(!(a==='mark'&&view==='wrong')){
     save();header();const next=document.createElement('div');next.innerHTML=question(q,exam,tab==='practice'||exam?$$('.item').indexOf(el)+1:0);
     const fresh=next.firstElementChild;el.replaceWith(fresh);math(fresh);
     if(exam){const vals=Object.values(trial);$('#summary h3').textContent=`正确 ${vals.filter(x=>x.ok).length} / ${vals.length}　待自评 ${vals.filter(x=>x.ok===null).length}`}
     if(a==='submit')fresh.querySelector('.feedback').scrollIntoView({block:'nearest'});
     if(a==='retry')fresh.scrollIntoView({block:'nearest'});return
   }
 }else return;
 save();render(reset)
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b&&!b.disabled)change(b)});
document.addEventListener('submit',e=>e.preventDefault());
document.addEventListener('input',e=>{
 const el=e.target.closest('[data-test="1"]');
 if(!el||showTrial)return;
 const v=new FormData(el.querySelector('form')).getAll('v').join(',');
 const m=state.drafts[examKey()]??={};
 m[el.dataset.q]={value:v,ok:null};save()
});
document.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search()}
});
$('#restore').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{if(f.size>30000000)throw Error();const x=JSON.parse(await f.text());if(x.key!==key)throw Error();const next=validate(x.state);
 if(!confirm('用导入的进度覆盖当前记录？'))return;
 state=next;modal.close();view='home';save();render();notice('进度已恢复')}
 catch{notice('无法导入，请选择同一版本的有效进度文件')}
};
if(!all.some(t=>t.core))state.level='all';
render();
})();
