// Session snapshots contain original items, blank positions and all attempts.
const ok=s=>s==='exact'||s==='near'
const statusLabel={exact:'完全正确',near:'基本正确',pending:'待确认',wrong:'错误'}
const selfLabel={yes:'会',some:'不熟',no:'不会'}
const longMode=()=>session.opt.level===4
const writing=()=>session.opt.mode==='write'
function shuffleCopy(a,seed){
 const tmp=[...a]
 for(let i=tmp.length-1;i>0;i--){seed=(Math.imul(1664525,seed)+1013904223)>>>0;const j=seed%(i+1);[tmp[i],tmp[j]]=[tmp[j],tmp[i]]}
 return tmp
}
function makeRecord(){
 const opt={...setup},seed=crypto.getRandomValues(new Uint32Array(1))[0],topics=selectedTopics()
 if(opt.mode==='flash')opt.view='card'
 if(retest&&retest.some(x=>x.source!==x.topic))opt.quotes=true
 const itemList=[]
 for(const it of topics){
   const ed=it.id
   const quoteOnly=retest?.some(r=>r.topic===ed)&&!retest.some(r=>r.source===ed)
   if(!quoteOnly)itemList.push(clone(it))
   if(opt.quotes)it.quotes.forEach((q,i)=>{
     const id=ed+'q'+i
     if(retest&&!retest.some(r=>r.source===id))return
     itemList.push({id,origin:ed,book:bookNo(it),lessonTitle:it.lessonTitle,unitTitle:it.unitTitle,frameIndex:it.frameIndex,page:q.page,author:q.author,title:it.title+' · 引语',question:q.author+'是如何论述这一问题的？',text:q.text,frame:it.frame,unit:it.unit,lesson:it.lesson,skip:[],core:q.core,focus:q.focus||[],deep:q.deep||[],aliases:it.aliases,quotes:[]})
   })
 }
 let items=opt.order==='random'?shuffleCopy(itemList,seed):itemList
 if(opt.order==='errors'){
   const ratio=it=>{const p=stat.points.get(it.origin||it.id);return (p?.bad||0)/(p?.attempts||1)}
   items.sort((a,b)=>ratio(b)-ratio(a))
 }
 items.forEach((it,i)=>{
   const previous=retest?.find(r=>r.source===it.id)?.snapshot
   if(previous?.text&&previous.text!==it.text){
     it.text=previous.text;it.skip=previous.skip;it.core=previous.core;it.fixed=[];it.fromHistory=true
   }
   const forced=(retest||[]).filter(r=>r.source===it.id&&r.level!==4&&r.mode==='write').map(r=>({answer:r.answer,start:r.start}))
   const isLong=opt.level===4&&['write','mask'].includes(opt.mode)
   const blanks=isLong?E.sentences(it).map(answer=>({answer})):E.generate(it,opt.mode==='read'||opt.mode==='flash'?1:opt.level,seed+i,forced)
   const seen=new Map()
   it.parts=blanks.map(a=>{
     const k=E.normalize(a.answer);let order=seen.get(k)||0;seen.set(k,order+1)
     return {...a,key:(isLong?'s':'w')+k+'#'+(isLong?order:a.start),input:''}
   })
   it.raw=''
 })
 if(!items.length||items.some(it=>it.parts.length===0))throw Error('没有可用的考点，请检查编辑后的题库。')
 const id=uid()
 return {id,version:EPOCH,created:Date.now(),updated:Date.now(),name:titleFor(topics),pos:0,opt,seed,items,scroll:0}
}
function begin(){
 session=makeRecord();state.prefs.last={...session.opt};focusKey=null;persist();go('practice')
}
function topicHead(it,i){
 return `<div class="source"><span>${esc(sourceName(it))+(it.origin?' · '+ic('Quote',15)+' '+esc(it.author):'')}</span><span>第 ${it.page} 条</span></div>
 <h2 class="topic-name">${esc(it.title)}</h2>${it.fromHistory?attention('此题使用上次出错时的课文，保留原考点位置。'):''}`
}
function styledText(item,marks=true){
 // Style exemptions and keywords without ever deriving HTML from textbook strings.
 const ordered=[]
 for(const [cls,phrases] of [['skip',item.skip],['keyword',marks?item.core:[]]]){
  for(const phrase of [...phrases].sort((a,b)=>b.length-a.length)){
    if(!phrase)continue
    let j=-1
    while((j=item.text.indexOf(phrase,j+1))>=0){
      if(!ordered.some(v=>j<v.end&&j+phrase.length>v.start))ordered.push({start:j,end:j+phrase.length,cls})
    }
  }
 }
 let html='',cursor=0
 for(const v of ordered.sort((a,b)=>a.start-b.start)){
   html+=esc(item.text.slice(cursor,v.start))+'<span class="'+v.cls+'">'+esc(item.text.slice(v.start,v.end))+'</span>'
   cursor=v.end
 }
 return html+esc(item.text.slice(cursor))
}
function plainSection(it,start,end){
 let s=esc(it.text.slice(start,end))
 for(const phrase of it.skip)if(phrase)s=s.replaceAll(esc(phrase),'<span class="skip">'+esc(phrase)+'</span>')
 return s
}
function blankHTML(part,i,j){
 const key=i+'-'+j, cls=part.status||''
 if(!writing())return b('reveal',part.open?esc(part.answer):ic('EyeOff',15),'coverword '+(part.open?'opened':''),key,'aria-label="揭开或隐藏第 '+(j+1)+' 空"')
 return `<span class="slot ${cls}"><textarea aria-label="第 ${j+1} 空" data-fill="${key}" placeholder="${j+1}" rows="1" spellcheck="false" autocorrect="off" autocomplete="off" maxlength="300" enterkeyhint="next">${esc(part.input)}</textarea>${part.hint||part.revealed?'<sup>提</sup>':''}</span>`
}
function practiceText(it,i){
 const mode=session.opt.mode
 if(mode==='read')return `<div class="passage read">${styledText(it)}</div>`
 if(mode==='flash')return `<div class="flash ">${it.back?
  '<div class="passage read">'+styledText(it)+'</div>':
  '<div class="prompt"><div class="modeicon m3">'+ic('Layers',29)+'</div><h2>'+esc(it.question)+'</h2><p>在心里想好答案，再翻面核对</p></div>'}
  ${b('flip',ic('RotateCcw',17)+(it.back?'回到问题':'翻看答案'),'secondary block',i)}</div>`
 if(longMode()){
   if(mode==='mask')return `<div class="longmask">${it.open?'<div class="passage">'+styledText(it)+'</div>':''}${b('toggleAll',ic(it.open?'EyeOff':'Eye')+(it.open?'重新遮挡':'揭开整节原文'),'secondary block',i)}</div>`
   return `<textarea class="longbox" data-fill="${i}-0" aria-label="整节默写" placeholder="根据小标题连续默写，按原文分句。举例部分可省略。" spellcheck="false" maxlength="14000">${esc(it.raw)}</textarea>`
 }
 let html='',last=0
 it.parts.forEach((p,j)=>{html+=plainSection(it,last,p.start)+blankHTML(p,i,j);last=p.end})
 return '<div class="passage">'+html+plainSection(it,last,it.text.length)+'</div>'
}
function diffView(answer,input){
 const diff=E.diff(answer,input)
 const row=(t,side,kind)=>'<div class="diffline"><small>'+t+'</small><span>'+diff.map(k=>k.kind==='equal'?esc(k[side]):'<mark class="'+kind+'">'+(esc(k[side])||'▯')+'</mark>').join('')+'</span></div>'
 return row('我的', 'input','bad')+row('原文','expected','good')
}
function feedback(it,i){
 if(!writing())return ''
 const parts=it.parts,checked=parts.filter(a=>a.status)
 if(!checked.length)return ''
 const done=checked.filter(p=>ok(p.status)).length
 return `<div class="feedback">
 <div class="flex"><b>核对结果</b><small>${done} / ${parts.length} ${longMode()?'句':'空'}答对</small></div>
 ${parts.map((p,j)=>{
   if(!p.status||p.status==='exact'&&!p.hint&&!p.revealed)return ''
   const key=i+'-'+j
   return `<div id="diff-${key}" class="detail ${p.status}"><div class="flex"><b>第 ${j+1} ${longMode()?'句':'空'} · ${statusLabel[p.status]}</b>${p.revealed?pill('已看原文','warn'):p.hint?pill('首字提示','warn'):''}</div>
   ${p.status!=='exact'?diffView(p.answer,p.input):''}
   ${p.status==='wrong'?b('correctAt',ic('PenLine',14)+'返回订正','link',key):''}
   ${p.status==='pending'?'<div class="pickjudge">'+b('decline','算错','secondary sm',key)+b('accept','意思正确','secondary sm',key)+b('learnAlias','正确并记住','primary sm',key)+'</div>':''}</div>`
 }).join('')}
 </div>`
}
function practiceCard(it,i){
 const mask=session.opt.mode==='mask',full=session.opt.view==='full'
 const info=it.skip.length&&(session.opt.mode==='flash'?it.back:!longMode()||session.opt.mode==='read'||it.open)?'<div class="legend"><i></i>浅灰文字仅供阅读，不计分</div>':''
 return `<article data-item="${i}" class="card topic">
 ${topicHead(it,i)}
 ${practiceText(it,i)}
 ${info}
 ${!longMode()&&mask?b('toggleAll',ic('Eye',17)+(it.parts.every(p=>p.open)?'遮住全部':'揭开全部'),'link revealall',i):''}
 ${mask?`<div class="rating"><label>这条知识点背得怎么样？</label>${Object.entries(selfLabel).map(([k,v])=>b('rate',v,k===it.rate?'on':'',i,'data-rate="'+k+'"')).join('')}</div>`:''}
 ${full&&writing()?`<div class="inlineActions">${b('hint',ic('Lightbulb',16)+'首字','link',i)}${b('showText','查看原文','link',i)}${session.opt.timing!=='all'?b('gradeTopic','核对本节','secondary sm',i):''}</div>`:''}
 <div data-fb="${i}">${feedback(it,i)}</div>
 </article>`
}
// Keep indexes absolute in snapshots, form keys, scroll position and the jump dialog.
const batchSize=12
function batched(s){return s.opt.view==='full'&&s.items.length>84}
function batchStart(s){return batched(s)?Math.floor(s.pos/batchSize)*batchSize:0}
function fullCards(s){
 if(!batched(s))return s.items.map(practiceCard).join('')
 const from=batchStart(s),to=Math.min(from+batchSize,s.items.length)
 return s.items.slice(from,to).map((t,j)=>practiceCard(t,from+j)).join('')
}
function batchControls(s){
 const from=batchStart(s),end=Math.min(from+batchSize,s.items.length)
 return `<div class="batchnav">${b('batch','上一组','secondary sm',from-batchSize,from?'':'disabled')}<span>第 ${from+1}–${end} 项</span>${b('batch','下一组','secondary sm',end,end<s.items.length?'':'disabled')}</div>`
}
actions.batch=n=>moveTo(+n)
function practicePage(){
 const s=session,opt=s.opt,full=opt.view==='full',last=s.pos===s.items.length-1,it=s.items[s.pos]
 if(opt.mode==='read')it.seen=true
 const checked=it.parts.every(p=>p.status)&&!it.dirty
 const doneTxt=writing()?'交卷':'完成'
 const timing={topic:'按知识点核对',blank:'切换空格核对',all:'整篇核对'}[opt.timing]
 const modeLabel=MODE[opt.mode]+(['write','mask'].includes(opt.mode)?' · '+LEVEL[opt.level]:'')
 const stepLabel=last?(writing()?'整篇交卷':'完成练习'):'下一题'
 const action=full||last?'finish':'next'
 const check=writing()&&!full&&opt.timing!=='all'
 const tabs=opt.mode!=='flash'?b('switch',ic(full?'Layers':'Rows3',16)+(full?'卡片':'全文'),'link'):''
 return `<div class="practop">
 <div class="practitle">${ib('exit','ChevronLeft','保存并退出')}<div class="grow"><h2>${modeLabel}</h2><small>${writing()?timing+' · ':''}${full?'全文':'卡片'}模式</small></div>${tabs}${ib('jump','List','练习目录')}</div>
 <div class="flex prog"><progress id="practiceProgress" max="${s.items.length}" value="${s.pos+1}"></progress><span id="practiceCount">${s.pos+1} / ${s.items.length}</span></div></div>
 ${full?fullCards(s):practiceCard(it,s.pos)}
 <div class="actionsbar pracbar">
 ${batched(s)?batchControls(s):''}
 ${writing()&&!full?`<div class="assist">${b('hint',ic('Lightbulb',16)+'首字提示','link',s.pos)}${b('showText',ic('BookOpen',16)+'查看原文','link',s.pos)}${last?'<small class="push" id="fillCount">'+fillStatus(it)+'</small>':b('finish','整篇交卷','link push')}</div>`:''}
 <div class="flex">
 ${!full&&s.items.length>1?b('prev',ic('ChevronLeft',20),'secondary previous','',`aria-label="上一题" ${!s.pos?'disabled':''}`):''}
 ${check?b('gradeTopic','核对本节',checked?'secondary grow':'primary grow',s.pos):''}
 ${b(action,(full?doneTxt:stepLabel)+ic(full||last?'Check':'ArrowRight',18),(!check||checked?'primary':'secondary')+' grow')}
 </div></div>`
}
function fillStatus(it){return longMode()?it.raw.length+' 字':'已填 '+it.parts.filter(p=>p.input.trim()).length+' / '+it.parts.length}
const probe=document.createElement('canvas').getContext('2d')
function sizeField(el){
 if(el.classList.contains('longbox')){
  el.style.height='auto';el.style.height=Math.max(el.scrollHeight+4,270)+'px';return
 }
 const style=getComputedStyle(el)
 probe.font=style.fontSize+' '+style.fontFamily
 const w=Math.max(77,Math.ceil(probe.measureText(el.value).width+24))
 el.parentElement.style.width=Math.min(el.parentElement.parentElement.clientWidth-2,w)+'px'
 el.style.height='auto';el.style.height=Math.max(29,el.scrollHeight+1)+'px'
}
function mountInputs(){$$('textarea[data-fill]').filter(el=>el.value.length).forEach(sizeField)}
function locatePart(key){
 const [i,j]=key.split('-').map(Number),item=session.items[i]
 return {i,j,item,p:item.parts[j]}
}
function editInput(el){
 const {item,p}=locatePart(el.dataset.fill)
 if(longMode()){item.raw=el.value; for(const a of item.parts)delete a.status}
 else{p.input=el.value;delete p.status;el.parentElement.className='slot'}
 item.dirty=true
 sizeField(el)
 const i=session.items.indexOf(item)
 if($('#fillCount'))$('#fillCount').textContent=fillStatus(item)
 const out=$('[data-fb="'+i+'"]')
 if(out&&out.children.length)out.innerHTML=feedback(item,i)
 persist(true)
}
function gradePart(p,input,status){
 if(!p.first){p.first=status;p.original=input}
 else if(p.first==='pending'&&!p.status&&input!==p.original)p.first='wrong'
 if(p.resolved&&p.resolved.input===input)status=p.resolved.status
 p.status=status;p.input=input
}
function gradeTopic(it){
 if(longMode()){
   const aligned=E.align(it,it.raw)
   aligned.forEach((row,i)=>gradePart(it.parts[i],row.input,row.status))
 }else for(const p of it.parts)gradePart(p,p.input,E.judge(p.answer,p.input,it.aliases))
 it.dirty=false
}
function refreshFeedback(i){
 const it=session.items[i]
 const node=$('[data-fb="'+i+'"]')
 if(node)node.innerHTML=feedback(it,i)
 if(!longMode())it.parts.forEach((p,j)=>{
  const el=$('[data-fill="'+i+'-'+j+'"]');if(el)el.parentElement.className='slot '+(p.status||'')
 })
}
function checkPrevious(key){
 if(!session||view!=='practice'||!writing()||session.opt.timing!=='blank')return
 const {item,p,i}=locatePart(key)
 if(longMode()){if(item.raw.trim())gradeTopic(item)}
 else if(p.input.trim())gradePart(p,p.input,E.judge(p.answer,p.input,item.aliases))
 refreshFeedback(i); persist()
}
function changeFocus(el){
 const key=el.dataset.fill
 if(focusKey&&key!==focusKey)checkPrevious(focusKey)
 focusKey=key
 const {i}=locatePart(key)
 session.pos=i
 updateCounter()
}
function updateCounter(){
 if(!$('#practiceProgress'))return
 $('#practiceProgress').value=session.pos+1
 $('#practiceCount').textContent=(session.pos+1)+' / '+session.items.length
}
let anchoredY=null
function rememberPosition(){
 session.scroll=scrollY
 const article=$('[data-item="'+session.pos+'"]')
 if(!article?.getBoundingClientRect)return
 const box=article.getBoundingClientRect()
 session.readerWidth=document.documentElement.clientWidth
 session.inTopic=Math.min(1,Math.max(0,(108-box.top)/box.height))
}
function restorePosition(){
 const target=$('[data-item="'+session.pos+'"]')
 const ratio=Number(session.inTopic)||0
 if(target?.getBoundingClientRect&&session.readerWidth!==document.documentElement.clientWidth){
  const box=target.getBoundingClientRect()
  scrollTo(0,Math.max(0,scrollY+box.top-108+box.height*ratio))
 }else scrollTo(0,session.scroll||0)
 anchoredY=scrollY
}
function moveTo(n,goDiff=false){
 if(n<0||n>=session.items.length)return
 if(session.pos!==n&&focusKey)checkPrevious(focusKey)
 session.pos=n;focusKey=null
 if(session.opt.mode==='read')session.items[n].seen=true
 if(session.opt.view==='card')render()
 else{
   if(batched(session)&&!$('[data-item="'+n+'"]'))render()
   updateCounter()
   $('[data-item="'+n+'"]')?.scrollIntoView({block:'start'})
 }
 if(goDiff)$('[data-item="'+n+'"] .pending.detail')?.scrollIntoView({block:'center'})
 anchoredY=scrollY
 rememberPosition()
 persist()
}
function hintPart(i){
 const it=session.items[i]
 const j=longMode()?0:focusKey?.startsWith(i+'-')?Number(focusKey.split('-')[1]):it.parts.findIndex(p=>!p.input)
 if(j<0){toast('先点一下想提示的空格');return}
 const p=it.parts[j],first=[...p.answer.trim()][0]
 if(!ok(p.status)){
   p.hint=true
   if([...E.normalize(p.answer)].length===1)p.revealed=true
   persist()
 }
 const el=$('[data-fill="'+i+'-'+j+'"]')
 if(el&&!longMode()&&!el.parentElement.querySelector('sup'))el.insertAdjacentHTML('afterend','<sup>提</sup>')
 focusKey=i+'-'+j
 el?.scrollIntoView({block:'center'})
 toast((longMode()?'第一句':'第 '+(j+1)+' 空')+'的首字是「'+first+'」')
}
actions.start=begin
actions.gradeTopic=id=>{
 const i=+id,it=session.items[i]
 gradeTopic(it);persist();render(true)
 const errors=it.parts.filter(p=>!ok(p.status)).length
 toast(errors?'有 '+errors+' 处需要检查':'这一节全对了')
 $('[data-fb="'+i+'"]')?.scrollIntoView({block:'nearest'})
}
actions.switch=()=>{
 session.opt.view=session.opt.view==='card'?'full':'card'
 focusKey=null;render();moveTo(session.pos)
}
actions.prev=()=>moveTo(session.pos-1)
actions.next=()=>moveTo(session.pos+1)
actions.jump=()=>{
 pop('练习目录',session.items.map((it,i)=>b('jumpTo','<span class="no">'+pad(i+1)+'</span><span class="grow">'+esc(it.title)+'<small>'+esc(sourceName(it))+' · 第 '+it.page+' 条</small></span>'+(writing()?it.parts.filter(p=>p.input||p.status).length+'/'+it.parts.length:it.rate?selfLabel[it.rate]:it.seen?'已读':'')+ic('ChevronRight',15),'listrow block',i)).join(''))
}
actions.jumpTo=n=>{modal.close();moveTo(+n)}
actions.reveal=k=>{const {p}=locatePart(k);p.open=!p.open;render(true);persist()}
actions.toggleAll=n=>{
 const it=session.items[n]
 it.open=!it.parts.every(p=>p.open)
 it.parts.forEach(p=>{p.open=it.open});render(true);persist()
}
actions.rate=(id,node)=>{session.items[id].rate=node.dataset.rate;render(true);persist()}
actions.flip=n=>{const it=session.items[n];it.back=!it.back;it.seen=true;render(true);persist()}
actions.hint=id=>hintPart(+id)
actions.correctAt=key=>{
 const {i}=locatePart(key)
 const el=$('[data-fill="'+(longMode()?i+'-0':key)+'"]')
 if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'center'});if(!longMode())el.select()}
}
actions.showText=n=>{
 const it=session.items[n]
 ask('查看完整原文？','本节尚未独立答对的部分会记为看过答案，得分为零。','查看原文',()=>{
  const current=longMode()?E.align(it,it.raw):it.parts.map(p=>({input:p.input,status:E.judge(p.answer,p.input,it.aliases)}))
  it.parts.forEach((p,j)=>{
    const status=p.resolved&&p.resolved.input===current[j].input?p.resolved.status:current[j].status
    if(!(ok(status)&&ok(p.first)&&!p.hint))p.revealed=true
  })
  persist();render(true)
  pop(it.title,'<div class="passage read">'+styledText(it)+'</div>',b('close','继续练习','primary block'))
 })
}
function resolvePending(key,correct,keep){
 const {i,item,p}=locatePart(key)
 const status=correct?'near':'wrong'
 if(p.first==='pending')p.first=status
 p.resolved={input:p.input,status};p.status=status
 if(keep){
   const t=topic(item.origin||item.id),ed=clone(t)
   for(const obj of [ed,item]){
     const list=obj.aliases[p.answer]||[]
     obj.aliases[p.answer]=[...new Set([...list,p.input])]
   }
   saveEdit(ed)
 }
 persist();refreshFeedback(i);toast(keep?'已加入本机认可答案':'已确认')
}
actions.accept=key=>resolvePending(key,true,false)
actions.learnAlias=key=>resolvePending(key,true,true)
actions.decline=key=>resolvePending(key,false,false)
actions.exit=()=>{
 if(!session)return go('home')
 rememberPosition();persist();focusKey=null;session=null;anchoredY=null;go('home')
}
actions.resume=id=>{
 const r=id?state.drafts[id]:draftList()[0]
 if(!r||r.deleted){toast('没有找到这份练习');return}
 session=r;focusKey=null;go('practice')
 restorePosition()
}

// Submissions are immutable events. A completed draft becomes a tombstone.
function submission(){
 const s=session,mode=s.opt.mode,now=Date.now()
 const entry={id:s.id,updated:now,day:dateKey(now),name:s.name,opt:s.opt,items:[]}
 const count={n:0,first:0,good:0,credit:0}
 s.items.forEach(it=>{
   const row={id:it.id,origin:it.origin,book:bookNo(it),lesson:it.lesson,frame:it.frame,title:it.title,page:it.page,rows:[],rate:it.rate,seen:it.seen,
     text:it.text,skip:it.skip,core:it.core,author:it.author}
   if(mode==='write'){
     row.rows=it.parts.map(p=>{
       const reasons=[]
       if(!ok(p.first))reasons.push(E.normalize(p.original)?'首错':'留空')
       if(!ok(p.status)&&ok(p.first))reasons.push(E.normalize(p.input)?'答错':'留空')
       if(p.hint)reasons.push('首字提示')
       if(p.revealed)reasons.push('查看原文')
       const score=E.score(p)
       count.n++;count.credit+=score
       if(ok(p.status))count.good++
       if(ok(p.first)&&!p.hint&&!p.revealed)count.first++
       return {key:p.key,start:p.start,answer:p.answer,original:p.original,input:p.input,reasons,status:p.status,score}
     })
   }else if(mode==='mask'&&it.rate){
     row.rows.push({key:'self',answer:it.title,input:selfLabel[it.rate],reasons:it.rate==='yes'?[]:[selfLabel[it.rate]]})
   }
   entry.items.push(row)
 })
 entry.signature=mode+'|'+s.opt.level+'|'+s.items.map(it=>it.id).sort().join(',')
 if(count.n)Object.assign(entry,count,{score:Math.round(count.credit*100/count.n),firstRate:Math.round(count.first*100/count.n),finalRate:Math.round(count.good*100/count.n)})
 return entry
}
function complete(){
 const report=submission()
 state.history[report.id]=report
 state.drafts[report.id]={id:report.id,deleted:true,updated:Date.now()}
 reportId=report.id;focusKey=null;session=null;save();go('results')
}
function reviewSubmission(){
 session.items.forEach(gradeTopic)
 persist();render(true)
 const pending=session.items.findIndex(it=>it.parts.some(p=>p.status==='pending'))
 if(pending>=0){moveTo(pending,true);toast('有表述需要你确认，确认后再交卷');return}
 const r=submission()
 pop('整篇核对完成',`<div class="preflight"><strong>${r.good} / ${r.n}</strong><p>当前答对${longMode()?'的句子':'的空格'} · 首次独立正确率 ${r.firstRate}%</p></div>
 ${r.good<r.n?'<p class="explain">可以返回订正，改对得半分。已查看原文的部分不计分。</p>':''}
 <div class="list">${r.items.map((it,i)=>{
  const num=it.rows.filter(a=>!ok(a.status)).length
  return b('locateMistake','<span class="grow">'+esc(it.title)+'<small>'+esc(sourceName(it))+'</small></span>'+pill(num?num+' 处需订正':'已答对',num?'warn':'')+ic('ChevronRight',14),'listrow',i)
 }).join('')}</div>`,b('close','返回练习','secondary')+b('complete','确认交卷','primary'))
}
actions.locateMistake=id=>{modal.close();moveTo(+id);$('[data-item="'+id+'"] .detail.wrong')?.scrollIntoView({block:'center'})}
actions.complete=complete
actions.finish=()=>{
 if(writing()){
   const missing=session.items.reduce((n,it)=>n+(longMode()?Number(!it.raw.trim()):it.parts.filter(p=>!p.input.trim()).length),0)
   if(missing)ask('还有内容未填写','尚有 '+missing+(longMode()?' 节':' 空')+' 未填写。现在核对将记录首次留空，仍能返回订正。','继续核对',reviewSubmission)
   else reviewSubmission()
 }else{
  const missing=session.items.filter(it=>!it.rate).length
  if(session.opt.mode==='mask'&&missing)ask('有 '+missing+' 项未自评','只记录已自评的知识点。可以取消并继续自评。','完成练习',complete)
  else complete()
 }
}
function resultDetails(it,idx,input){
 const unit=state.history[reportId].opt.level===4?'句':'空'
 const original=it.text?b('reportText',ic('BookOpen',16)+'查看原文 · 第 '+it.page+' 条','link report-link',idx):''
 if(!input)return original
 return original+it.rows.map((p,j)=>{
  if(!p.reasons.length)return ''
  return `<div class="detail"><b>第 ${j+1} ${unit} · ${esc(p.reasons.join('、'))} · ${p.score} 分</b>${diffView(p.answer,p.original??p.input)}
  ${p.original!==p.input?'<small>最后填写 · '+esc(p.input||'留空')+'（'+statusLabel[p.status]+'）</small>':''}</div>`
 }).join('')
}
function resultPage(){
 const r=state.history[reportId]
 if(!r)return subHeader('练习结果')+empty('History','这份记录不可用')
 const input=r.opt.mode==='write',mask=r.opt.mode==='mask'
 const prev=stat.history.find(v=>v.updated<r.updated&&v.signature===r.signature)
 const unit=r.opt.level===4?'句':'空'
 const count=r.items.filter(it=>it.rate==='yes').length
 const missed=r.items.filter(it=>it.rows.some(p=>p.reasons.length))
 const comp=prev?'上次 '+prev.score+' 分 · '+(r.score>prev.score?'提高 '+(r.score-prev.score)+' 分':r.score===prev.score?'成绩持平':'下降 '+(prev.score-r.score)+' 分'):'同一范围、难度和模式下的首次成绩'
 const rate=(label,n)=>`<div class="meter flex"><span>${label}</span><progress max="100" value="${n}"></progress><b>${n}%</b></div>`
 return subHeader('练习结果','home',link('history','记录'))+`<div class="setbody">
  <div class="card result"><span class="tag">${esc(r.name)} · ${MODE[r.opt.mode]}</span>
  ${resultBuddy(r,missed)}
   ${input?`<div class="score">${r.score}<small> 分</small></div><p>${comp}</p>
   <div class="summary">共 ${r.n} ${unit}　答对 ${r.good}　答错 ${r.n-r.good}　得分 ${r.credit} / ${r.n}</div>
   ${rate('首次独立正确率',r.firstRate)}${rate('最终正确率',r.finalRate)}`:`<div class="score">${ic('CircleCheck',50)}</div>
   <h2>${mask?'自评完成':'本次学习结束'}</h2>
   <p>${mask?'自评会 '+count+' 项 · 不熟或不会 '+missed.length+' 项 · 未评 '+(r.items.length-missed.length-count)+' 项':'本次范围共 '+r.items.length+' 项'}</p>`}
  </div>
  ${input?attention('首次独立正确得 1 分，订正或首字提示后答对得 0.5 分，看过原文或未答对得 0 分。'):''}
  ${sec('知识点表现',missed.length?link('wrong','去错题本'):'')}
  <div class="card list">${r.items.map((it,idx)=>{
    const bad=it.rows.filter(p=>p.reasons.length)
    const label=input?it.rows.filter(p=>ok(p.status)).length+' / '+it.rows.length+' '+unit:(selfLabel[it.rate]|| (mask?'未评':'已结束'))
    const review=it.rows.map(p=>stat.errors.get(it.id+'|'+p.key))
    const mastery=input?'<small>当前已掌握 '+review.filter(x=>x&&!x.active&&x.streak>=2).length+' 项 · 待复习 '+review.filter(x=>x?.active).length+' 项</small>':''
    const head='<span class="grow">'+esc(it.title)+'<small>'+esc(sourceName(it))+(it.author?' · '+esc(it.author):'')+'</small>'+mastery+'</span>'+pill(label,bad.length?'warn':'')
    const lazy=r.items.length>24
    return '<details '+(lazy?'data-report="'+idx+'"':input&&bad.length?'open':'')+'><summary class="listrow">'+head+ic('ChevronDown',16)+'</summary><div class="reportdiff">'+(lazy?'':resultDetails(it,idx,input))+'</div></details>'
  }).join('')}</div>
  ${stat.active.length?sec('建议复习')+`<div class="card list">${range(stat.active,x=>x.topic).filter(id=>topic(id)).slice(0,3).map(id=>topicRow(id,'retryPoint','再次练习 · 整段重挖')).join('')}</div>`:''}
  <div class="actionsbar">${b('home','回到学习页','secondary grow')}${b('new','开始新练习','primary grow')}</div></div>`
}
actions.reportText=idx=>{
 const it=state.history[reportId].items[idx]
 pop(it.title,'<div class="source"><span>'+esc(sourceName(it))+(it.author?' · '+esc(it.author):'')+'</span><span>第 '+it.page+' 条</span></div>'+
 (it.skip?.length?attention('浅灰文字仅供阅读，不计分。'):'')+'<div class="passage read">'+styledText(it)+'</div>',b('close','返回结果','primary block'))
}
let reviewLimit=24
function reviewPage(){
 const list=reviewFilter==='mastered'?stat.mastered:stat.active
 const topics=new Map()
 for(const row of list)if(topic(row.topic)){
  if(!topics.has(row.topic))topics.set(row.topic,[])
  topics.get(row.topic).push(row)
 }
 return `<header class="mainhead"><h1>错题本</h1>${b('reviewRule',ic('CircleHelp',17)+'掌握规则','link')}</header>
 <div class="setbody">
 ${reviewBuddy(list)}
 <div class="choice c2">${b('wrong','待复习 '+stat.active.length,reviewFilter==='active'?'on':'')}${b('mastered','已掌握 '+stat.mastered.length,reviewFilter==='mastered'?'on':'')}</div>
 ${!list.length?empty('NotebookPen',reviewFilter==='active'?'还没有待复习的考点':'还没有连续两天答对的考点','分两天独立答对同一考点，就能把它移到已掌握。',b('new','开始练习','primary')):''}
 ${[...topics.keys()].slice(0,reviewLimit).map(id=>{
  const rows=topics.get(id),t=topic(id)
  return `<section class="card mistakes"><div class="source"><span>${esc(sourceName(t))}</span><span>第 ${t.page} 条</span></div>
  <h3>${esc(t.title)}</h3>
  ${rows.map((r,i)=>`<div class="errline"><b>${esc(r.answer)}</b>
  <small>${esc(r.why.join('、'))} · ${r.errors} 次记录 · 独立答对 ${r.streak}/2 天</small>
  ${r.why.length&&r.mode==='write'&&r.example!==r.answer?'<small>上次填写　'+esc(r.example||'留空')+'</small>':''}</div>`).join('')}
  ${retryButtons(id,rows)}</section>`
 }).join('')}${topics.size>reviewLimit?b('moreReview','查看更多 · 剩余 '+(topics.size-reviewLimit)+' 个知识点','secondary block'):''}</div>`
}
actions.moreReview=()=>{reviewLimit+=24;render(true)}
actions.reviewRule=()=>pop('如何标为已掌握','<p class="explain">第一次填错、提交留空、使用提示或自评不熟，都会记录在这里。连续两次在不同日期独立答对同一考点，就会移出待复习。同日练习只算一天。之后再错，还会回到这里。</p>')
actions.wrong=()=>{reviewLimit=24;reviewFilter='active';go('wrong')}
actions.mastered=()=>{reviewLimit=24;reviewFilter='mastered';go('wrong')}
const reviewType=r=>r.mode==='mask'?'self':r.level===4?'sentence':'word'
const reviewNames={word:'挖空',sentence:'整节默写',self:'遮挡背诵'}
function retryGroups(rows){
 const groups=[]
 for(const row of rows){
  const type=reviewType(row)
  let bucket=groups.find(g=>g.type===type&&g.rows.every(o=>o.source!==row.source||
    (o.snapshot?.text===row.snapshot?.text&&(type!=='word'||o.start+o.answer.length<=row.start||row.start+row.answer.length<=o.start))))
  if(!bucket){bucket={type,rows:[]};groups.push(bucket)}
  bucket.rows.push(row)
 }
 return groups
}
function retryButtons(id,rows){
 const groups=retryGroups(rows)
 const repeated=groups.length>range(rows,reviewType).length
 return (repeated?attention('同一位置有多个考点或不同版本，已分组保留。'):'')+
 groups.map(({type,rows:part},n)=>b('retryPoint','重练 · '+reviewNames[type]+(repeated?' · 第 '+(n+1)+' 组（'+part.length+' 项）':'')+ic('RotateCcw',15),'secondary block',id,'data-type="'+type+'" data-batch="'+n+'"')).join('')
}
actions.retryPoint=(id,node)=>{
 const rows=(view==='wrong'&&reviewFilter==='mastered'?stat.mastered:stat.active).filter(r=>r.topic===id)
 const groups=retryGroups(rows)
 if(!node?.dataset?.type&&groups.length>1)return pop('选择复习方式','<div class="mistakes">'+retryButtons(id,rows)+'</div>')
 const group=groups[Number(node?.dataset?.batch)]||groups.find(g=>g.type===node?.dataset?.type)||groups[0]
 const list=group?.rows||[]
 if(!list.length)return
 const first=list[0]
 selected=new Set([id]);retest=list
 setup={...initial,mode:first.mode==='mask'?'mask':'write',level:first.level,quotes:list.some(r=>r.topic!==r.source)}
 go('setup')
}
function historyPage(){
 return subHeader('练习记录')+`<div class="setbody">${stat.history.length?'<div class="card list">'+stat.history.map(r=>
 b('result','<span class="bookicon">'+ic(MODE_ICON[r.opt.mode])+'</span><span class="grow"><b>'+esc(r.name)+'</b><small>'+briefDate(r.updated)+' · '+MODE[r.opt.mode]+(r.opt.mode==='write'?' · '+LEVEL[r.opt.level]:'')+'</small></span><strong>'+(r.score!=null?r.score+' 分':r.items.length+' 项')+'</strong>'+ic('ChevronRight',16),'listrow',r.id)).join('')+'</div>':empty('History','还没有练习记录','完成一次练习后，就能在这里查看结果。')}</div>`
}
function draftsPage(){
 return subHeader('继续练习')+'<div class="setbody">'+(draftList().map(r=>'<div class="draftrow">'+draftCard(r)+b('deleteDraft',ic('Trash2',15)+'移除','link',r.id)+'</div>').join('')||empty('BookMarked','没有未完成的练习'))+'</div>'
}
actions.drafts=()=>go('drafts')
actions.history=()=>go('history')
actions.result=id=>{reportId=id;go('results')}
actions.deleteDraft=id=>ask('移除这份练习？','已完成的学习记录会保留。','移除',()=>{
 state.drafts[id]={id,deleted:true,updated:Date.now()};save();render()
},true)
