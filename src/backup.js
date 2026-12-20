// Local library changes and backup/restore. Nothing is uploaded by a file.
let editId='',editBack='',editBase='',fixedEdits=[]
function minePage(){
 const s=V.status()
 const row=(action,icon,name,hint='')=>b(action,ic(icon)+'<span class="grow"><b>'+name+'</b>'+(hint?'<small>'+esc(hint)+'</small>':'')+'</span>'+ic('ChevronRight',17),'listrow')
 return `<header class="mainhead"><h1>我的</h1>${pill('本机存储')}</header>
  <div class="setbody"><div class="card mineinfo">
  <div class="flex">${brand()}<span class="push">Demo 0.2</span></div>
  <p id="storeInfo">${esc(s.message)}</p><small>${esc(activeName)} · ${catalogItems.length} 个知识点 · 已改 ${catalogItems.filter(x=>state.edits[x.id]?.item).length} 项</small></div>
  ${wardrobe()}
  ${sec('背诵资料')}<div class="card list">${row('materials','LibraryBig','更换资料','导入 JSON、下载模板或切回内置资料')}</div>
  ${sec('学习管理')}<div class="card list">${row('drafts','BookMarked','未完成的练习',draftList().length+' 份')}${row('history','History','练习记录')}${row('editList','SquarePen','编辑题库','修改课文、挖空词和认可答案')}</div>
  ${sec('数据与备份')}<div class="card list">${row('export','Download','导出备份','保存进度、错题、个人修改和成绩')}
  ${row('import','Upload','导入备份','与本机记录合并，冲突时保留副本')}
</div>
  ${attention('学习备份保存所有资料和作答。要换一套复习材料，请点「更换资料」。')}
  ${sec('使用帮助')}<div class="card list">${row('guide','CircleHelp','练习与判分说明')}</div>
  <div class="footnote">小奶娃陪伴版</div></div>`
}
actions.mine=()=>go('mine')
actions.guide=()=>pop('练习与判分',`<div class="instructions"><h3>怎么选题</h3><p>从“学习”开始新练习，勾选目录左侧的方框。点击标题展开下一级，可跨专题选择。搜索时“全选结果”只添加匹配项，“清空已选”会清除全部选择。超过 84 项的全文练习每组显示 12 项，用“下一组”继续或点练习目录跳转，交卷时核对整份练习。四档难度中，前三档挖空，第四档只看小标题连写原文。</p><h3>怎样核对</h3><p>忽略空白与常见标点。核准过的说法算基本正确，和完全正确同分。没把握的表述请你亲自确认。“正确并记住”会写入本机题库。错答中的红色和绿色分别标出差异和原文。</p>
<h3>怎样计分</h3><p>独立答对得满分。改对或使用首字提示后答对得半分。直接看完整答案为零分。长段按句计分。遮挡自评和闪卡不计入默写成绩。</p>
<h3>怎样复习</h3><p>错题本会标明出错原因。重练时保留错词，其他空重新生成。不同日期连续两次独立答对同一考点就标为已掌握。</p></div>`)
function saveEdit(item,fromEditor=false){
 const id=item.id
 const other=state.edits[id],next={id,item,updated:Date.now()}
 if(fromEditor&&other?.item&&editBase!==JSON.stringify(other.item)&&JSON.stringify(item)!==JSON.stringify(other.item)){
   next.variants=[{item:other.item,updated:other.updated},...(other.variants||[])]
 }
 state.edits[id]=next;save()
}
let editBook=1
actions.editBook=n=>{editBook=+n;render()}
function editListPage(){
 const rows=BOOK.filter(t=>bookNo(t)===editBook)
 const tabs=bookNumbers.map(n=>b('editBook',esc(books[n-1]),editBook===n?'on':'',n,'aria-pressed="'+(editBook===n)+'"')).join('')
 return subHeader('编辑题库',editBack||'mine')+'<div class="setbody">'+attention('修改保存在本机。'+'新练习使用修改版，进行中的练习继续用原题。')+
 '<div class="editBooks">'+tabs+'</div>'+sec(esc(books[editBook-1]))+range(rows,t=>t.lesson).map(n=>sec(groupName(n)+' · '+esc(rows.find(t=>t.lesson===n).lessonTitle||''))+`<div class="card list">${rows.filter(t=>t.lesson===n).map(t=>topicRow(t.id,'edit',t.frame+(state.edits[t.id]?.variants?.length?' · 有其他版本':state.edits[t.id]?.item?' · 已修改':''))).join('')}</div>`).join('')+'</div>'
}
function editorPage(){
 const it=topic(editId),prev=state.edits[editId]
 editBase=JSON.stringify(prev?.item||it)
 fixedEdits=clone(it.fixed||[])
 const input=(key,title,v,h=2)=>`<label class="field">${title}<textarea id="ed-${key}" rows="${h}" maxlength="9000" spellcheck="false">${esc(v)}</textarea></label>`
 const alias=Object.entries(it.aliases).map(([k,vs])=>k+' = '+vs.join(' | ')).join('\n')
 return subHeader('编辑知识点','editReturn',prev?.item?b('restore','恢复材料','link'):'' )+`<div class="setbody">
 ${sec(esc(it.title))}<small>${esc(sourceName(it))} · 第 ${it.page} 条</small>
 ${prev?.variants?.length?b('versions','查看其他版本（'+prev.variants.length+'）','secondary block'):''}
 <div class="card editfields">
 ${input('text','正文 · 每段一行',it.text,10)}
 <div class="pin-box">${b('pinText',ic('Highlighter',16)+'将选中文字设为必挖','secondary sm')}
 <small>在上方正文长按选词。相同词语可指定某一次出现的位置。</small>
 <div id="fixedWords">${pinList()}</div></div>
 ${input('question','闪卡问题',it.question,2)}
 ${attention('以下词组用竖线 | 分隔，须能在正文找到。未指定位置的核心词默认挖第一处。')}
 ${input('core','核心必挖词',it.core.join(' | '))}
 ${input('focus','重点词语',it.focus.join(' | '),3)}
 ${input('deep','关键短语',it.deep.join(' | '),3)}
 ${input('skip','免背的原文片段',it.skip.join(' | '))}
 ${input('aliases','认可答案 · 每行填写「原词 = 说法一 | 说法二」',alias,3)}
 </div><div class="actionsbar">${b('preview','预览修改并保存','primary block')}</div></div>`
}
function pinList(){
 return fixedEdits.map((x,i)=>b('unpin','第 '+(x.start+1)+' 字 · '+esc(x.answer)+ic('X',14),'pill',i)).join('')
}
actions.pinText=()=>{
 const el=$('#ed-text')
 const raw=el.value.slice(el.selectionStart,el.selectionEnd)
 const answer=raw.trim()
 if(!E.normalize(answer)||/[\n\r]/.test(answer)||answer.length>80)return toast('请选中正文中 1 到 80 个字，不跨段。')
 const start=el.selectionStart+raw.indexOf(answer)-(el.value.length-el.value.trimStart().length)
 if(fixedEdits.some(x=>x.start<start+answer.length&&start<x.start+x.answer.length))return toast('选区与已固定的位置重叠')
 fixedEdits.push({start,answer})
 fixedEdits.sort((x,y)=>x.start-y.start)
 $('#fixedWords').innerHTML=pinList()
 toast('已标记，请预览后保存')
}
actions.unpin=n=>{fixedEdits.splice(+n,1);$('#fixedWords').innerHTML=pinList()}
actions.editList=()=>{editBook=1;editBack=view==='catalog'?'catalogBack':'mine';go('editList')}
actions.editReturn=()=>go('editList')
actions.edit=id=>{editBook=bookNo(topic(id));editId=id;go('editor')}
actions.restore=()=>ask('恢复材料原文？','本机对这条知识点的课文和考点修改将被撤销，历史练习保持不变。','恢复',()=>{
 state.edits[editId]={id:editId,updated:Date.now(),deleted:true};save();render();toast('已恢复材料原文')
},true)
actions.versions=()=>{
 const versions=state.edits[editId]?.variants||[]
 pop('其他版本',versions.map((v,i)=>`<details><summary>${briefDate(v.updated)} 的副本</summary><div class="passage">${esc(v.item.text)}</div><p>核心词 · ${esc(v.item.core.join(' · '))}</p>${b('adopt','使用这份副本','secondary',i)}</details>`).join(''))
}
actions.adopt=id=>{
 const prev=state.edits[editId],v=prev.variants[id]
 const variants=prev.variants.filter(x=>x!==v)
 if(prev.item)variants.push({item:prev.item,updated:prev.updated})
 state.edits[editId]={id:editId,item:v.item,variants,updated:Date.now()}
 save();modal.close();render();toast('已切换版本')
}
actions.preview=()=>{
 const get=k=>$('#ed-'+k).value.trim(),split=s=>[...new Set(s.split(/[|｜\r\n]/).map(t=>t.trim()).filter(Boolean))]
 const it=clone(topic(editId));it.text=get('text');it.question=get('question')
 it.fixed=clone(fixedEdits)
 if(it.fixed.some(x=>it.text.slice(x.start,x.start+x.answer.length)!==x.answer))return toast('正文有改动，请移除错位标记并重新选词')
 if(!it.question||!it.text)return toast('请填写完整正文和闪卡问题')
 for(const key of ['skip','core','focus','deep']){
  it[key]=split(get(key))
  const missing=it[key].find(x=>!it.text.includes(x))
  if(missing)return toast('正文找不到“'+missing.slice(0,20)+'”，请重新标记')
 }
 it.aliases={}
 for(const line of get('aliases').split('\n').filter(t=>t.trim())){
  const [k,values]=line.split(/[=＝]/).map(t=>t.trim())
  if(!k||!values||!split(values).length||['constructor','__proto__','prototype'].includes(k))return toast('请按「原词 = 认可说法」填写')
  if(![it.text,...it.quotes.map(q=>q.text)].some(s=>E.normalize(s).includes(E.normalize(k))))return toast('认可答案中的原词不在正文或引语中')
  it.aliases[k]=split(values)
 }
 const terms=E.generate(it,1,43)
 if(!terms.length||it.core.some(w=>!terms.some(p=>p.answer===w))||it.fixed.some(x=>!terms.some(p=>p.start===x.start&&p.answer===x.answer)))return toast('必挖词为空、重叠或落入免背区，请检查位置')
 if(!E.sentences(it).length)return toast('请至少保留一句可练的正文')
 const marks=E.generate(it,2,43)
 let last=0,html=''
 for(const p of marks){html+=esc(it.text.slice(last,p.start))+'<span class="keyword">'+esc(p.answer)+'</span>';last=p.end}
 html+=esc(it.text.slice(last))
 pendingAction=()=>{saveEdit(it,true);go('editList');toast(state.edits[it.id].variants?.length?'保存成功，已保留其他版本':'已保存修改')}
 pop('修改预览',attention('高亮为二档挖空示例。新开始的练习将使用这份课文。')+'<div class="passage read">'+html+'</div>',b('close','继续修改','secondary')+b('confirm','保存修改','primary'))
}
function validate(s){
 const str=x=>typeof x==='string'
 const arr=x=>Array.isArray(x)&&x.every(str)
 const itemOK=t=>t&&str(t.id)&&str(t.title)&&str(t.text)&&Number.isInteger(t.lesson)&&Number.isInteger(t.page)&&
   (t.book===undefined||(Number.isInteger(t.book)&&t.book>=1))&&t.text.length<=10000&&
   (!t.fixed||(Array.isArray(t.fixed)&&t.fixed.every(m=>str(m.answer)&&Number.isInteger(m.start)&&t.text.slice(m.start,m.start+m.answer.length)===m.answer)))&&
   ['skip','core','focus','deep'].every(k=>arr(t[k])&&t[k].every(Boolean))&&Array.isArray(t.quotes)&&t.quotes.every(q=>str(q.text)&&arr(q.core))&&t.aliases&&Object.values(t.aliases).every(arr)
 const opts=t=>t&&Object.hasOwn(MODE,t.mode)&&[1,2,3,4].includes(t.level)&&['card','full'].includes(t.view)&&['sequence','random','errors'].includes(t.order)&&['all','topic','blank'].includes(t.timing)
 const validStatus=v=>!v||Object.hasOwn(statusLabel,v)
 if(!s||s.version!==1||!s.prefs||!s.drafts||!s.edits||!s.history)return false
 if(s.packs!==undefined){
  if(!s.packs||typeof s.packs!=='object'||Array.isArray(s.packs))return false
  for(const [key,data] of Object.entries(s.packs)){
   if(!/^p[a-z0-9-]+$/.test(key))return false
   try{Materials.prepare(data)}catch{return false}
  }
 }
 if(s.prefs.activePack!==undefined&&(typeof s.prefs.activePack!=='string'||(s.prefs.activePack!==''&&!Object.hasOwn(s.packs||{},s.prefs.activePack))))return false
 if(s.prefs.christmas!==undefined&&typeof s.prefs.christmas!=='boolean')return false
 if(s.prefs.last&&!opts(s.prefs.last))return false
 for(const d of live(s.drafts)){
  if(!opts(d.opt)||!Array.isArray(d.items)||!d.items.length||!Number.isInteger(d.pos)||!d.items[d.pos]||!str(d.name))return false
  for(const t of d.items){
   if(!itemOK(t)||!str(t.raw)||!Array.isArray(t.parts)||!t.parts.length||!t.parts.every(p=>str(p.answer)&&str(p.input)&&str(p.key)&&validStatus(p.status)&&validStatus(p.first)))return false
  }
 }
 for(const d of Object.values(s.edits)){
  if((!d.deleted&&(!itemOK(d.item)||d.id!==d.item.id))||d.variants?.some(v=>!itemOK(v.item)||v.item.id!==d.id))return false
 }
 for(const r of live(s.history)){
  if(!opts(r.opt)||!str(r.day)||!str(r.name)||!Array.isArray(r.items)||!r.items.every(i=>str(i.title)&&Number.isInteger(i.page)&&(!i.text||(str(i.text)&&arr(i.core)&&arr(i.skip)))&&Array.isArray(i.rows)&&i.rows.every(p=>arr(p.reasons)&&str(p.key)&&str(p.answer)&&str(p.input)&&validStatus(p.status)&&(!p.score||Number.isFinite(p.score)))))return false
  if(r.opt.mode==='write'&&!['score','n','good','credit','firstRate','finalRate'].every(k=>Number.isFinite(r[k])))return false
 }
 return true
}
actions.export=()=>{
 pop('导出学习记录',`<p class="explain">备份含答案、进度和自定义题库。请保存到自己的设备上。若无法下载，可以复制下方文字。</p>
 <textarea class="backupText" id="backupText" readonly rows="5">${esc(JSON.stringify({format:"politics-recall-demo/1",state}))}</textarea>`,b('copyData',ic('Copy',16)+'复制','secondary')+b('download',ic('Download',16)+'保存文件','primary'))
}
actions.copyData=async()=>{
 const el=$('#backupText')
 el.select();el.setSelectionRange(0,el.value.length)
 try{
  if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(el.value)
  else if(!document.execCommand('copy'))throw Error()
  toast('已复制备份')
 }catch{toast('已选中文字，请长按复制')}
}
actions.download=()=>{
 const a=document.createElement('a')
 const url=URL.createObjectURL(new Blob([$('#backupText').value],{type:'application/json'}))
 a.href=url;a.download='政治背默示例备份-'+dateKey()+'.json';document.body.appendChild(a);a.click();a.remove()
 setTimeout(()=>URL.revokeObjectURL(url),30000)
}
actions.import=()=>pop('导入学习记录',`<label class="field">选择 JSON 备份<input id="importFile" type="file" accept=".json,application/json"/></label>
 <label class="field">或粘贴备份文字<textarea id="restoreText" class="backupText" rows="6"></textarea></label>`,b('close','取消','secondary')+b('loadBackup','检查备份','primary'))
actions.loadBackup=()=>{
 try{
  const file=JSON.parse($('#restoreText').value)
  if(file.items)return toast('这是背诵资料，请用「更换资料」打开')
  if(file.format!=='politics-recall-demo/1')throw Error()
  const imported=file.state
  if(!validate(imported))throw Error()
  const merged=V.merge(state,imported)
  if(!validate(merged))throw Error()
  ask('合并学习记录？','合并后共 '+(1+Object.keys(merged.packs||{}).length)+' 套资料、'+live(merged.history).length+' 条成绩、'+live(merged.drafts).length+' 份未完成练习、'+live(merged.edits).length+' 处题库修改。重复记录仅保留一份。','合并',async()=>{
    pop('正在合并','<p>请稍等，正在保存进度。</p>')
    state=V.merge(state,imported)
    loadTopics(state.prefs.activePack)
    try{await V.save(state)}finally{modal.close()}
    render()
    toast(V.status().storage==='memory'?'本次已合并，但设备无法保存，请保留原备份':'备份已合并')
  })
 }catch{toast('请使用示例版备份，未修改本机记录')}
}
