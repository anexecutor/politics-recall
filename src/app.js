// Shared UI, navigation, and session-derived statistics.
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
const app=$('#app'), modal=$('#modal'), E=globalThis.Engine, V=globalThis.Vault
const esc=value=>String(value??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))
const ic=(name,size=20,extra='')=>`<svg aria-hidden="true" class="ico ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]||ICONS.CircleHelp}</svg>`
const b=(act,body,cls='',id='',attrs='')=>`<button type="button" class="${cls}" data-act="${act}" data-id="${esc(id)}" ${attrs}>${body}</button>`
const ib=(act,name,label,id='',cls='')=>b(act,ic(name),'iconbtn '+cls,id,`title="${esc(label)}" aria-label="${esc(label)}"`)
const link=(act,txt,id='')=>b(act,txt+ic('ChevronRight',16),'link',id)
const sec=(name,other='')=>`<div class="section-head"><h2>${name}</h2>${other}</div>`
const muted=s=>`<span class="muted">${s}</span>`
const pad=v=>String(v).padStart(2,'0')
const dateKey=(t=Date.now())=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
const briefDate=t=>{const d=new Date(t);return (dateKey(t)===dateKey()?'今天':(d.getMonth()+1)+'月'+d.getDate()+'日')+' '+pad(d.getHours())+':'+pad(d.getMinutes())}
const uid=()=>Date.now().toString(36)+'-'+Array.from(crypto.getRandomValues(new Uint32Array(2))).map(v=>v.toString(36)).join('')
const clone=a=>JSON.parse(JSON.stringify(a))
const live=o=>Object.values(o||{}).filter(d=>!d.deleted)
const newest=o=>live(o).sort((a,b)=>b.updated-a.updated)
const range=(ar,fn)=>[...new Set(ar.map(fn))]
const EPOCH='politics-recall-demo-1'
const MODE={write:'输入默写',mask:'遮挡背诵',read:'原文阅读',flash:'问答闪卡'}
const MODE_ICON={write:'PenLine',mask:'EyeOff',read:'BookOpenText',flash:'Layers'}
const LEVEL=['','核心名词','重点词语','关键短语','完整默写']
let catalogItems,byId,books,bookNumbers,defaultTopic,activeName,packKey
function loadTopics(key=''){
 const custom=key&&state.packs?.[key]
 packKey=custom?key:''
 activeName=custom?custom.name:DEFAULT_NAME
 catalogItems=custom?Materials.compile(Materials.prepare(custom),key):BOOK
 byId=new Map(catalogItems.map(t=>[t.id,t]))
 books=range(catalogItems,t=>t.subject)
 bookNumbers=range(catalogItems,bookNo)
 defaultTopic=catalogItems[0]
}
function currentRecords(table){
 return newest(table).filter(r=>byId.has(r.items[0]?.origin||r.items[0]?.id))
}
const draftList=()=>currentRecords(state.drafts)
const zh=['〇','一','二','三','四','五','六','七','八','九','十','十一','十二','十三']
const bookNo=t=>t?.book||1
const bookLabel=n=>'专题 '+n
const bookKey=n=>'book'+n
const lessonKey=t=>bookNo(t)+'-'+t.lesson
const frameKey=t=>lessonKey(t)+'-'+(t.frameIndex||t.id.split('-')[1])
function sourceName(it){
 const t=byId.get(it.origin||it.id)||it
 return [...new Set([t.subject||books[bookNo(t)-1],t.lessonTitle||groupName(t.lesson),t.frame].filter(Boolean))].join(' · ')
}
function recentBook(){
 const last=[draftList()[0],stat.history[0]].filter(Boolean).sort((a,b)=>b.updated-a.updated)[0]?.items?.[0]
 return bookNo(byId.get(last?.origin||last?.id)||defaultTopic)
}
const groupName=n=>'第'+(zh[n]||n)+'章'
const initial={mode:'write',view:'card',level:1,order:'sequence',timing:'topic',quotes:false}
let state,view='home',session=null,setup={...initial},selected=new Set(),openNodes=new Set(),reviewFilter='active',reportId='',pendingAction=null,stat,toastId,oldPage='',focusKey=null
const actions=Object.create(null)
function topic(id) {
 const base=byId.get(id),ed=state.edits[id]
 if(!ed||ed.deleted||!base)return base
 // The catalog supplies the path. Do not rewrite a previously saved edit.
 const {subject,book,unit,unitTitle,lesson,lessonTitle,frameIndex,frame,page,endPage}=base
 return {...base,...ed.item,id,subject,book,unit,unitTitle,lesson,lessonTitle,frameIndex,frame,page,endPage}
}
const allTopics=()=>catalogItems.map(it=>topic(it.id))
const attention=s=>`<p class="noteline">${ic('Info',16)}<span>${s}</span></p>`
function toast(msg){
 const t=$('#toast')
 if(modal.open){modal.append?.(t);t.classList.add('in-dialog')}
 else{document.body?.append(t);t.classList.remove('in-dialog')}
 t.textContent=msg;t.classList.add('show');clearTimeout(toastId);toastId=setTimeout(()=>t.classList.remove('show'),2300)
}
function clearToast(){
 const t=$('#toast')
 if(!t?.classList)return
 clearTimeout(toastId);t.classList.remove('show')
 if(t.parentElement===modal){document.body.append(t);t.classList.remove('in-dialog')}
}
function pop(title,body,buttons='',wide=false){
 clearToast()
  modal.className=wide?'wide':''
  modal.innerHTML=`<div class="dialoghead"><h2>${esc(title)}</h2>${ib('close','X','关闭')}</div><div class="dialogbody">${body}</div>${buttons?'<div class="dialogfoot">'+buttons+'</div>':''}`
  if(!modal.open)modal.showModal()
  modal.querySelector('.dialogbody').scrollTop=0
}
function ask(title,text,ok,fn,danger=false){
  pendingAction=fn
  pop(title,'<p class="explain">'+esc(text)+'</p>',b('close','取消','secondary')+b('confirm',esc(ok),danger?'danger':'primary'))
}
function empty(name,t,msg='',action=''){
 return `<div class="empty">${ic(name,34)}<h3>${esc(t)}</h3>${msg?'<p>'+esc(msg)+'</p>':''}${action}</div>`
}
function subHeader(title,back='home',suffix=''){
 return `<header class="subhead">${ib(back,'ChevronLeft','返回')}<h1>${esc(title)}</h1><div class="right">${suffix}</div></header>`
}
const pill=(s,kind='')=>' <span class="pill '+kind+'">'+esc(s)+'</span>'
let saveTimer
function save(){clearTimeout(saveTimer);return V.save(state).catch?.(()=>toast('存档失败，请先导出备份'))}
function persist(typing=false){
 if(!session)return
 session.updated=Date.now()
 state.drafts[session.id]=session
 if(typing&&session.items.length>24){
  clearTimeout(saveTimer);saveTimer=setTimeout(save,160)
 }else save()
}
function progress(s){
 if(s.opt.mode==='write'&&s.opt.level!==4){
  const parts=s.items.flatMap(it=>it.parts),count=parts.filter(p=>p.input.trim()).length
  return {total:parts.length,count,ratio:Math.round(count*100/parts.length),label:'空'}
 }
 const total=s.items.length
 const count=s.items.filter(it=>s.opt.mode==='write'?it.raw.trim():s.opt.mode==='mask'?!!it.rate:!!it.seen).length
 return {total,count,ratio:Math.round(count*100/total),label:'项'}
}
function stats(){
 const history=currentRecords(state.history), input=history.filter(r=>r.opt.mode==='write')
 const points=new Map(),errors=new Map()
 for(const r of [...history].reverse()){
  for(const item of r.items) {
    const k=item.origin||item.id
    if(!points.has(k))points.set(k,{seen:0,bad:0,ids:new Set(),attempts:0})
    const p=points.get(k);p.seen++
    const rows=item.rows||[]
    for(const row of rows){
      const key=item.id+'|'+row.key
      const prev=errors.get(key)
      p.attempts++;if(row.reasons.length)p.bad++
      p.ids.add(key)
      const updated=E.updateReview(prev||null,{id:r.id+'|'+key,date:r.day,reasons:row.reasons})
      errors.set(key,{...updated,key,topic:k,source:item.id,title:item.title,page:item.page,
       snapshot:row.reasons.length?item:prev?.snapshot,
       answer:row.answer,start:row.start,example:row.reasons.length?(row.original??row.input):prev?.example,when:r.updated,
       why:row.reasons.length?row.reasons:prev?.why||[],mode:r.opt.mode,level:r.opt.level,
       hits:(prev?.hits||0)+(row.reasons.some(v=>v==='首错'||v==='留空'||v==='不会')?1:0)})
    }
  }
 }
 const all=[...errors.values()].filter(x=>x.why?.length||x.streak>=2)
 const active=all.filter(x=>x.active).sort((a,b)=>b.hits-a.hits||b.errors-a.errors||b.when-a.when)
 const mastered=all.filter(x=>!x.active&&x.streak>=2)
 return {history,input,points,errors,active,mastered}
}
function brand(){
 return `<div class="brand"><span class="logo">${ic('BookOpen',22)}<i></i></span>政治背默<span class="brand-sep"></span><small>${packKey?'我的资料':'示例版'}</small></div>`
}
function nav(){
 const tabs=[['home','House','学习'],['catalog','LibraryBig','题库'],['wrong','NotebookPen','错题'],['mine','User','我的']]
 return `<nav aria-label="主导航">${tabs.map(([key,ico,name])=>b(key,ic(ico,22)+name,key===view?'current':'','',key===view?'aria-current="page"':'')).join('')}</nav>`
}
function draftCard(r){
 const {count,total,ratio,label}=progress(r)
 return b('resume',`<div class="flex"><span class="bookicon with-art">${trinket('book')}</span><div class="grow"><h3>${esc(r.name)}${r.conflictOf?pill('冲突副本','warn'):''}</h3><small>${MODE[r.opt.mode]} · ${['mask','write'].includes(r.opt.mode)?LEVEL[r.opt.level]:briefDate(r.updated)}</small></div>${ic('ChevronRight',18)}</div><div class="flex meter"><progress max="100" value="${ratio}"></progress><span>${count} / ${total} ${label}</span></div>`,'card draft block',r.id)
}
function trend(){
 const rec=stat.input.slice(0,7).reverse()
 if(!rec.length)return '<span>还没有练习记录</span>'
 if(rec.length===1)return ''
 const xy=rec.map((v,i)=>[7+i*92/Math.max(rec.length-1,1),26-v.firstRate*.22])
 return `<span>近 ${rec.length} 次练习</span><svg width="95" height="29" viewBox="0 0 106 29" role="img" aria-label="首次正确率 ${rec.map(r=>r.firstRate+'%').join('、')}"><polyline points="${xy.map(a=>a.join(',')).join(' ')}" fill="none" stroke="#c21b53" stroke-width="2"/>${xy.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.8" fill="#c21b53"/>`).join('')}</svg>`
}
function homepage(){
 const drafts=draftList()
 const rate=stat.input[0]?.firstRate
 const recommend=range(stat.active.filter(e=>topic(e.topic)),e=>e.topic).slice(0,3)
 const coverage=catalogItems.filter(x=>stat.points.has(x.id)).length
 const current=recentBook(),volume=catalogItems.filter(x=>bookNo(x)===current)
 const learned=volume.filter(x=>stat.points.has(x.id)).length
 const lessonIds=range(volume,x=>x.lesson)
 return `<header class="mainhead">${brand()}${b('history',ic('History',18)+'练习记录','link dark')}</header>
 <div class="overview">
 <div class="hero">
 ${homeArt()}<div class="heroin">
 <div class="welcome" aria-live="polite">${winterOn()?'一起背书，暖暖过冬！':'今天也一起加油呀！'}</div>
 <div class="firstRate">${rate??coverage}<small>${rate==null?' / '+catalogItems.length:'%'}</small></div>
 <div class="ratecaption">${rate==null?'已学习知识点':'首次正确率'}</div>
 <div class="trend">${trend()}</div>
 ${drafts.length?'<div class="flex">'+b('resume','继续练习'+ic('ArrowRight',17),'cta',drafts[0].id)+b('new',ic('Plus',16)+'新练习','add-practice')+'</div>':b('new','开始新练习'+ic('ArrowRight',18),'cta')}
 </div></div>
 <div class="card statcard">${[['catalog','BookOpen','已学习',coverage,'green'],['mastered','CircleCheck','已掌握',stat.mastered.length,'blue'],['wrong','Clock','待复习',stat.active.length,'orange']].map(([a,i,t,num,col])=>b(a,`<span class="statname ${col}">${ic(i,16)}${t}</span><strong>${num}</strong><small>${a==='catalog'?' 知识点':' 考点'}</small>`,'stat')).join('')}</div>
 </div>
 <section class="quick">${sec('选择练习方式')}<div class="card modes">${Object.keys(MODE).map(mode=>b('quick',`<span class="toy-stage">${toy(mode)}</span><span>${MODE[mode]}</span>`,'modebtn',mode)).join('')}</div></section>
 <div class="below">${drafts.length?'<section>'+sec('继续练习',link('drafts','全部 '+drafts.length))+draftCard(drafts[0])+'</section>':''}
 <section>${recommend.length?sec('推荐复习',link('wrong','错题本'))+`<div class="card list">${recommend.map(id=>topicRow(id,'retryPoint',stat.active.filter(a=>a.topic===id).length+' 个待复习考点')).join('')}</div>`:
 sec(esc(books[current-1]),link('catalog','全部目录'))+`<div class="card list">${lessonIds.slice(0,3).map(n=>lessonRow(current,n)).join('')}</div>`}</section>
 <section class="homebook">${sec('当前专题',link('catalog','选择范围'))}
 <div class="card bookinfo flex"><div class="cover"><small>复习资料</small><b>${esc(books[current-1])}</b><div>${current}</div></div>
 <div class="grow"><h3>${bookLabel(current)} · ${esc(books[current-1])}</h3><p>${lessonIds.length+' 章 / '+range(volume,frameKey).length+' 节'}</p>
 <progress value="${learned}" max="${volume.length}"></progress>
 <small>已学习 ${learned} / ${volume.length} 个知识点</small></div></div></section></div>`
}
function lessonRow(volume,n){
 const topics=catalogItems.filter(v=>bookNo(v)===volume&&v.lesson===n)
 return b('lesson',`<span class="no">${pad(n)}</span><span class="grow"><b>${esc(topics[0].lessonTitle||topics[0].frame)}</b><small>${range(topics,v=>v.frame).length} 节 · ${topics.length} 个知识点</small></span>${ic('ChevronRight',18)}`,'listrow',lessonKey(topics[0]))
}
function topicRow(id,act,sub){
 const it=topic(id)
 return b(act,`<span class="no">${pad(it.lesson)}</span><span class="grow"><b>${esc(it.title)}</b><small>${esc(books[bookNo(it)-1])} · ${esc(sub)}</small></span>${ic('ChevronRight',18)}`,'listrow',id)
}
function render(noScroll=false){
 const y=scrollY
 const tab=['home','catalog','wrong','mine'].includes(view)
 const ui={home:homepage,catalog:catalogPage,setup:setupPage,practice:practicePage,results:resultPage,
 wrong:reviewPage,history:historyPage,drafts:draftsPage,mine:minePage,materials:materialsPage,editor:editorPage,editList:editListPage}
 if(view!=='practice')stat=stats()
 const winter=winterOn()&&view!=='practice'
 const decorated=winter&&['home','catalog','setup'].includes(view)
 if(!decorated)globalThis.WinterFX?.destroy()
 app.innerHTML=`<div class="wrap ${view} ${tab?'withnav':''} ${winter?'christmas':''}">${V.status().storage==='memory'?'<div class="alert">临时模式 · 无法自动保存，退出前请先导出备份</div>':''}${decorated?fairyLights():''}${ui[view]()}${tab?nav():''}</div>`
 if(view==='practice')mountInputs()
 if(view==='catalog')updateTree()
 scrollTo(0,noScroll?y:0)
 if(decorated)globalThis.WinterFX?.update(view,true)
}
function go(target){clearToast();modal.close();view=target;render()}
