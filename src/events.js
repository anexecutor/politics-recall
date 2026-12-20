// User actions stay delegated so re-rendering doesn't lose event handlers.
actions.home=()=>{focusKey=null;go('home')}
actions.close=()=>{clearToast();modal.close();pendingAction=null}
actions.confirm=()=>{const fn=pendingAction;pendingAction=null;modal.close();return fn?.()}
let composing=false, scrollTimer, resizing
document.addEventListener('toggle',e=>{
 const el=e.target
 if(!el.open||el.dataset?.report===undefined||view!=='results'||!el.isConnected)return
 const r=state.history[reportId],idx=Number(el.dataset.report)
 const target=el.querySelector('.reportdiff')
 if(target&&!target.childElementCount)target.innerHTML=resultDetails(r.items[idx],idx,r.opt.mode==='write')
},true)
document.addEventListener('click',event=>{
 const el=event.target.closest('button[data-act]')
 if(!el||el.disabled)return
 const fn=actions[el.dataset.act]
 if(!fn)return
 try{
  const promise=fn(el.dataset.id,el,event)
  promise?.catch?.(err=>{console.error(err);toast(err.message)})
 }catch(err){console.error(err);toast(err.message)}
})
document.addEventListener('change',async e=>{
 const el=e.target
 if(el.dataset.tree)actions.pick(el.dataset.tree)
 if(el.id==='quotes')setup.quotes=el.checked
 if(el.id==='deckFile'&&el.files[0])await readDeckFile(el)
 if(el.id==='christmas'){
   state.prefs.christmas=el.checked
   save()
   render(true)
   $('#christmas')?.focus({preventScroll:true})
 }
 if(el.id==='importFile'&&el.files[0]){
   try{$('#restoreText').value=await el.files[0].text()}catch{toast('读取文件失败，请粘贴备份文字')}
 }
})
document.addEventListener('compositionstart',()=>{composing=true})
document.addEventListener('compositionend',e=>{
 composing=false
 if(e.target.dataset.fill)editInput(e.target)
 if(e.target.id==='filter'){query=e.target.value.trim();drawTree()}
})
document.addEventListener('input',e=>{
 const el=e.target
 if(el.id==='filter'&&!composing){
   query=el.value.trim();drawTree()
 }else if(el.dataset.fill){
   if(composing||e.isComposing)sizeField(el)
   else editInput(el)
 }
})
document.addEventListener('focusin',e=>{
 if(e.target.dataset.fill)changeFocus(e.target)
})
document.addEventListener('keydown',e=>{
 if(e.target.dataset.fill&&e.key==='Enter'&&!composing&&!e.isComposing&&e.keyCode!==229&&!longMode()){
  e.preventDefault()
  const fields=$$('textarea[data-fill]'),idx=fields.indexOf(e.target)
  if(fields[idx+1])fields[idx+1].focus()
  else if(batched(session)&&locatePart(e.target.dataset.fill).i+1<session.items.length){
   moveTo(locatePart(e.target.dataset.fill).i+1)
   $('textarea[data-fill]')?.focus()
  }else{checkPrevious(e.target.dataset.fill);e.target.blur()}
 }
})
function savePlace(){
 if(!session||view!=='practice')return
 rememberPosition()
 persist()
}
window.addEventListener('scroll',()=>{
 if(view!=='practice'||!session||modal.open)return
 if(anchoredY!==null&&Math.abs(scrollY-anchoredY)<2)return
 anchoredY=null
 if(session.opt.view==='full'){
   const cards=$$('[data-item]')
   let i=cards.findIndex(x=>x.getBoundingClientRect().bottom>130)
   if(scrollY+innerHeight>=document.documentElement.scrollHeight-1)i=cards.length-1
   if(i>=0){
    session.pos=Number(cards[i].dataset.item)
    if(session.opt.mode==='read')session.items[session.pos].seen=true
    updateCounter()
   }
 }
 clearTimeout(scrollTimer);scrollTimer=setTimeout(savePlace,220)
},{passive:true})
window.addEventListener('pagehide',savePlace)
document.addEventListener('visibilitychange',()=>{
 document.documentElement.classList.toggle('scene-paused',document.hidden)
 if(document.hidden)savePlace()
})
function adjustViewport(){
 const vv=visualViewport
 if(!vv)return
 const gap=vv.scale>1.02?0:Math.max(0,innerHeight-vv.height-vv.offsetTop)
 document.documentElement.style.setProperty('--kb',gap+'px')
 const el=document.activeElement
 if(el?.dataset.fill&&gap>60){
   const box=el.getBoundingClientRect()
   if(box.bottom>vv.height+vv.offsetTop-115||box.top<vv.offsetTop+105)el.scrollIntoView({block:'center'})
 }
}
window.visualViewport?.addEventListener('resize',adjustViewport)
window.visualViewport?.addEventListener('scroll',adjustViewport)
window.addEventListener('resize',()=>{clearTimeout(resizing);resizing=setTimeout(mountInputs,120)})
;(async()=>{
 opening.stage(48,'正在读取进度…')
 state=await V.init(validate)
 loadTopics(state.prefs.activePack)
 opening.stage(84,'正在准备首页…')
 render()
 opening.ready(winterOn())
 if(V.status().message.includes('无法读取'))toast(V.status().message)
 setInterval(()=>{const el=$('#storeInfo');if(el)el.textContent=V.status().message},2000)
})().catch(err=>{
 opening.close()
 console.error(err)
 app.innerHTML=`<div class="wrap">${brand()}<p>打开失败 · ${esc(err.message)}</p><p>请尝试支持本机存储的浏览器，或重新打开原始文件。</p></div>`
})
