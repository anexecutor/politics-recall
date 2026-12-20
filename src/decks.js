// Each import gets an isolated ID prefix. The original demo IDs stay valid for older drafts.
let materialsBack='mine', deckRead=0
function materialsPage(){
 const row=(key,name,count,info)=>{
  const current=key===packKey
  return b('switchPack',ic(current?'CircleCheck':'BookOpen',21)+
    '<span class="grow"><b>'+esc(name)+'</b><small>'+count+' 个知识点 · '+esc(info)+'</small></span>'+
    (current?pill('使用中'):ic('ChevronRight',16)),'listrow deckRow',key,current?'disabled':'')
 }
 const saved=Object.entries(state.packs||{}).reverse()
 return subHeader('更换资料',materialsBack)+`<div class="setbody">
 <div class="card deckIntro">
  <span class="toy-stage">${toy('read')}</span>
  <div class="grow"><h2>背自己的复习资料</h2><p>下载模板，换成自己的正文和核心词，再导入这里。每套资料单独记录进度。</p></div>
 </div>
 ${sec('导入新资料',b('downloadTemplate',ic('Download',15)+'下载模板','link'))}
 <div class="card deckInput">
  <input type="file" id="deckFile" accept=".json,application/json" hidden>
  ${b('chooseDeck',ic('Upload',19)+'选择 JSON 文件','primary block')}
  <details id="pasteDeck"><summary>或粘贴 JSON 文字</summary>
  <textarea class="backupText" rows="6" id="deckText" aria-label="背诵资料 JSON" placeholder="把资料文件里的完整内容粘贴到这里"></textarea>
  ${b('checkDeck','检查并预览','secondary block')}
  </details>
  <p class="deckError" id="deckError" role="alert"></p>
  ${b('formatHelp',ic('CircleHelp',16)+'格式说明与示例','link')}
 </div>
 ${sec('资料列表')}
 <div class="card list">
 ${row('',DEFAULT_NAME,BOOK.length,'内置资料')}
 ${saved.map(([key,p])=>row(key,p.name,p.items.length,'本机导入 · '+p.items[0].title)).join('')}
 </div>
 ${attention('点资料名称即可切换。换设备时，用「我的 → 导出备份」带走所有资料、改稿和练习记录。')}
 </div>`
}
actions.materials=()=>{
 materialsBack=view==='catalog'?'catalogBack':'mine'
 deckRead++
 go('materials')
}
actions.chooseDeck=()=>$('#deckFile').click()
actions.downloadTemplate=()=>{
 const link=document.createElement('a')
 const url=URL.createObjectURL(new Blob([JSON.stringify(TEMPLATE,null,2)+'\n'],{type:'application/json'}))
 link.href=url
 link.download='template.json'
 document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
actions.formatHelp=()=>{
 const example=TEMPLATE.items[1]
 const minimal={name:TEMPLATE.name,items:[{title:example.title,text:example.text,core:example.core}]}
 pop('资料文件怎么写',`<div class="instructions">
 <p>使用 UTF-8 编码的 JSON。<b>name</b> 是整套资料名，<b>items</b> 每一项对应一张练习卡。</p>
 <h3>最小示例</h3><pre class="deckCode">${esc(JSON.stringify(minimal,null,2))}</pre>
 <h3>每条必填</h3><p>title 是小标题，text 是完整正文，core 放一档要填的词。词语按原文填写，保留标点和字形。</p>
 <h3>可选字段</h3><p>id 标识条目。subject、chapter、section 依次是专题、章、节。question 用于问答闪卡，focus 和 deep 分别补充二、三档候选词。skip 列出免背片段，aliases 记录认可写法。</p>
 <p>四档由正文自动分句。资料和学习记录分别从「更换资料」与「导入备份」打开。</p></div>`,
 b('downloadTemplate','下载模板','secondary')+b('useTemplate','填入示例','primary'))
}
actions.useTemplate=()=>{
 const fill=()=>{
  modal.close()
  $('#pasteDeck').open=true
  $('#deckText').value=JSON.stringify(TEMPLATE,null,2)
  $('#deckText').scrollIntoView({block:'center'})
 }
 if($('#deckText').value.trim())ask('替换输入框里的文字？','已导入的资料和进度都会保留。','填入示例',fill)
 else fill()
}
function deckError(message){
 const tip=$('#deckError')
 if(tip){tip.textContent=message;tip.scrollIntoView({block:'nearest'})}
}
async function readDeckFile(el){
 const version=++deckRead,file=el.files[0]
 el.value=''
 try{
  const text=await file.text()
  if(el.isConnected&&version===deckRead)previewPack(text)
 }catch{if(el.isConnected&&version===deckRead)deckError('读取失败，请重选文件或粘贴 JSON 文字。')}
}
actions.checkDeck=()=>{deckRead++;previewPack($('#deckText').value)}
function previewPack(raw){
 const tip=$('#deckError')
 tip.textContent=''
 let pack
 try{pack=Materials.parse(raw)}catch(err){deckError(err.message);return}
 const items=Materials.compile(pack),first=items[0]
 const key=Object.keys(state.packs||{}).find(k=>JSON.stringify(state.packs[k])===JSON.stringify(pack))
 const parts=E.generate(first,1,0)
 let last=0,content=''
 parts.forEach(p=>{
  content+=esc(first.text.slice(last,p.start))+'<span class="deckBlank">'+esc(p.answer)+'</span>'
  last=p.end
 })
 content+=esc(first.text.slice(last))
 pendingAction=async()=>{
  const next=key||'p'+uid()
  if(!key){state.packs??={};state.packs[next]=pack}
  await activatePack(next)
 }
 const info=key?'这份资料已导入，直接接续上次的进度。':'将作为新资料保存，原有资料和记录都保留。'
 pop('资料预览',`<h3>${esc(pack.name)}</h3><p class="deckMeta">${items.length} 个知识点 · ${rangeInfo(items)}</p>
 <h3>${esc(first.title)}</h3><p class="deckMeta">粉色下划线标出第一条的一档挖空位置。</p>
 <div class="passage read">${content}</div>${attention(info)}`,
 b('close','返回','secondary')+b('confirm',key?'继续使用':'确认使用','primary'))
}
async function activatePack(key){
 if(key&&!Object.hasOwn(state.packs||{},key))return
 state.prefs.activePack=key
 loadTopics(key)
 // Keep every session snapshot intact, then re-derive selection and stats for the new material.
 reportId='';focusKey=null;reviewFilter='active';reviewLimit=24;editBook=1
 configure()
 await save()
 toast(V.status().storage==='memory'?'临时模式，离开前请导出备份':'已切换到「'+activeName+'」')
}
actions.switchPack=activatePack
