// Selection is always a set of leaf IDs. Group states are derived, not stored.
let tree=new Map(),rangeHint='',query='',selectBack='home',retest=null
function configure(mode='',scope=null){
 setup={...initial,...state.prefs.last}
 if(mode)setup.mode=mode
 selected=new Set(scope||[defaultTopic.id])
 openNodes=new Set()
 for(const it of catalogItems.filter(q=>selected.has(q.id))){
  openNodes.add(bookKey(bookNo(it)))
  if(it.unit)openNodes.add('unit'+bookNo(it)+'-'+it.unit)
  if(selected.size<=10){openNodes.add('lesson'+lessonKey(it));openNodes.add('frame'+frameKey(it))}
 }
 query='';retest=null;selectBack=view==='mine'?'mine':'home'
 go('catalog')
}
function treeButton(key,label,depth=0,ids=[],children='',tip=''){
 const open=openNodes.has(key)||query
 tree.set(key,ids)
 const leaf=!children
 return `<div class="branch depth${depth}"><div class="tree-line">
 <label class="tick"><input class="groupcheck" type="checkbox" aria-label="选择${esc(label)}" data-tree="${esc(key)}"/><i>${ic('Check',14)}${ic('Minus',14)}</i></label>
 ${b(leaf?'pick':'fold',`<span class="grow">${esc(label)}${tip?'<small>'+esc(tip)+'</small>':''}</span>${!leaf?' <span class="selcount">0 / '+ids.length+'</span>'+ic(open?'ChevronDown':'ChevronRight',17):'<small>第 '+topic(ids[0]).page+' 条</small>'}`,'treename',key,leaf?'':'aria-expanded="'+!!open+'"')}
 </div>${!leaf?' <div class="children" '+(open?'':'hidden')+'>'+(open?children():'')+'</div>':''}</div>`
}
let matching=[]
function matchTopic(x){
 if(!query)return true
 const n=bookNo(x)
 const q=query.replace(/\s/g,'').toLowerCase()
 const label=bookLabel(n).replace(' ','')
 const terms=[books[n-1],x.title,x.frame,x.text,x.lessonTitle,groupName(x.lesson),'第'+x.lesson+'章',x.unitTitle,x.id]
 if(x.unit)terms.push('第'+zh[x.unit]+'单元','第'+x.unit+'单元')
 const book=q.match(/^专题([0-9]+|[一二三四五六七八九十]+)/)
 if(book&&book[1]!==String(n)&&book[1]!==zh[n])return false
 const remaining=book?q.slice(book[0].length):q
 return !remaining||[label,...terms].some(v=>String(v||'').toLowerCase().replace(/\s/g,'').includes(remaining))
}
function treeHtml(){
 tree=new Map()
 const topics=allTopics().filter(matchTopic)
 const ids=rows=>rows.map(t=>t.id)
 matching=ids(topics)
 if(!topics.length)return empty('SearchX','没找到这段内容','试试其他标题或课文中的词语。')
 const groups=(rows,key,make)=>range(rows,key).map(k=>make(k,rows.filter(t=>key(t)===k))).join('')
 const leaves=rows=>rows.map(x=>treeButton(x.id,x.title,4,[x.id])).join('')
 const lessonsHtml=rows=>groups(rows,lessonKey,(key,ls)=>
  treeButton('lesson'+key,groupName(ls[0].lesson)+'　'+(ls[0].lessonTitle||''),2,ids(ls),()=>
   groups(ls,frameKey,(fr,fs)=>fs[0].frame===fs[0].lessonTitle?leaves(fs):
    treeButton('frame'+fr,fs[0].frame,3,ids(fs),()=>leaves(fs)))))
 return groups(topics,bookNo,(n,rows)=>treeButton(bookKey(n),bookLabel(n)+'　'+books[n-1],0,ids(rows),()=>
   rows[0].unit?groups(rows,x=>x.unit,(u,us)=>treeButton('unit'+n+'-'+u,'第'+zh[u]+'单元 · '+(us[0].unitTitle||''),1,ids(us),()=>lessonsHtml(us))):lessonsHtml(rows),
   (query?'匹配 ':'')+range(rows,lessonKey).length+' 章 · '+range(rows,frameKey).length+' 节'))
}
function drawTree(){
 $('#tree').innerHTML=treeHtml()
 updateTree()
}
function rangeInfo(topics){
 return range(topics,bookNo).length+' 个专题 · '+range(topics,lessonKey).length+' 章 · '+range(topics,frameKey).length+' 节'
}
function updateTree(){
 for(const input of $$('.groupcheck')){
   const ids=tree.get(input.dataset.tree),count=ids.filter(id=>selected.has(id)).length
   input.checked=count===ids.length;input.indeterminate=count>0&&count<ids.length
   const out=input.closest('.tree-line').querySelector('.selcount')
   if(out)out.textContent=count+' / '+ids.length
 }
 $('#amount').textContent='已选 '+selected.size+' 个知识点'
 const chosen=catalogItems.filter(t=>selected.has(t.id))
 if($('#rangeSummary'))$('#rangeSummary').textContent=chosen.length?rangeInfo(chosen):'可跨专题、跨章节组合'
 const all=$('[data-act="selectAll"]')
 if(all){all.textContent=query?'全选结果':'全部选中';all.disabled=!matching.some(id=>!selected.has(id))}
 const summary=$('#pickedBooks')
 if(summary)summary.innerHTML=range(chosen,bookNo).map(n=>b('removeBook',bookLabel(n)+' · '+chosen.filter(t=>bookNo(t)===n).length+' 目 '+ic('X',14),'pill',n,'aria-label="移除'+bookLabel(n)+'的选择"')).join('')||'尚未选择知识点'
 $('[data-act="nextSetup"]').disabled=!selected.size
}
function catalogPage(){
 return `<header class="mainhead"><h1>选择专题</h1>${chooserBuddy()}${link('editList','编辑题库')}</header>
 <div class="configpage">
 ${b('materials',ic('BookMarked',20)+'<span class="grow"><small>背诵资料</small><b>'+esc(activeName)+'</b></span><span class="link">更换资料'+ic('ChevronRight',15)+'</span>','card pack-entry flex')}
 <label class="search">${ic('Search',19)}<input type="search" id="filter" placeholder="搜索专题、章节、知识点或课文" value="${esc(query)}"/></label>
 ${sec('练习范围','<div class="flex">'+b('selectAll','全部选中','link')+b('clearPick','清空已选','link')+'</div>')}
 <div class="card tree" id="tree">${treeHtml()}</div>
 ${attention('点标题展开，勾选左侧方框选整组。搜索时仅勾选匹配内容。')}
 <div class="card other"><b>已选专题</b><div id="pickedBooks"></div></div>
 <div class="selectionbar flex"><div class="grow"><b id="amount"></b><small id="rangeSummary">可跨专题组合</small></div>${b('nextSetup','下一步'+ic('ArrowRight',18),'primary')}</div></div>`
}
function choice(group,items,selectedValue){
 return `<div class="choice c${items.length}">${items.map(([val,label,desc])=>b('option',label+(desc?'<small>'+desc+'</small>':''),val===selectedValue?'on':'',val,`data-group="${group}" aria-pressed="${val===selectedValue}"`)).join('')}</div>`
}
function selectedTopics(){return allTopics().filter(it=>selected.has(it.id))}
function titleFor(topics){
 const first=topics[0],n=bookNo(first),count=range(topics,bookNo).length
 if(topics.length===catalogItems.length&&topics.length>1)return activeName+' · 全部内容'
 if(count>1)return '跨专题练习 · '+count+' 个专题 '+range(topics,lessonKey).length+' 章'
 const label=books[n-1]+' · '
 if(topics.length===1)return label+first.title
 if(topics.length===catalogItems.filter(t=>bookNo(t)===n).length)return books[n-1]+' · 全部内容'
 if(range(topics,frameKey).length===1)return label+first.frame
 if(range(topics,lessonKey).length===1)return label+(first.lessonTitle||groupName(first.lesson))
 return label+range(topics,lessonKey).length+' 章'
}
function setupPage(){
 const topics=selectedTopics(),qcount=topics.reduce((sum,x)=>sum+x.quotes.length,0),filling=['write','mask'].includes(setup.mode)
 const group=(title,options)=>'<div class="setgroup"><h3>'+title+'</h3>'+options+'</div>'
 const prefer=retest?attention(({word:'保留原错词，按难度重新挖空。',sentence:'整节连写，按句核对原错句。',self:'重新背诵整条知识点后自评。'})[reviewType(retest[0])]):''
 return subHeader('练习设置',retest?'wrong':'catalogBack',chooserBuddy())+`<div class="setbody">
 ${b(retest?'wrong':'catalogBack',ic('BookOpenText')+'<span class="grow"><strong>'+esc(titleFor(topics))+'</strong><small>'+selected.size+' 个知识点 · '+rangeInfo(topics)+'</small></span>'+ic('ChevronRight',18),'card listrow block')}
 ${prefer}
 <div class="card settings">
 ${retest?group('练习方式',MODE[setup.mode]):group('练习方式',choice('mode',Object.entries(MODE).map(([id,name])=>[id,ic(MODE_ICON[id],18)+name]),setup.mode))}
 ${setup.mode!=='flash'?group('显示方式',choice('view',[['card','知识点卡片'],['full','全文背默']],setup.view)):''}
 ${filling?group('难度',choice('level',[1,2,3,4].map(n=>[n,zh[n]+'档',LEVEL[n]]),setup.level)+`<small>${['','重点回忆关键名词。','增加关键动词与限定词。','连贯默写完整短语。','只看小标题，整节连写。免背的列举不算分。'][setup.level]}</small>`):''}
 ${group('出题顺序',choice('order',[['sequence','原有顺序'],['random','随机抽取'],['errors','易错优先']],setup.order))}
 ${setup.mode==='write'?group('核对时机',choice('timing',[['blank','切换空格'],['topic','每个知识点'],['all','整篇交卷']],setup.timing)):''}
 ${qcount?`<label class="setgroup flex quote-toggle"><span class="grow"><b>加入独立引语</b><small>另附 ${qcount} 道与考点相关的引语题</small></span><input type="checkbox" role="switch" id="quotes" ${setup.quotes?'checked':''}/></label>`:''}
 </div>
 <div class="actionsbar">${b('start',ic('Play',18)+'开始练习','primary block')}</div></div>`
}
actions.new=()=>configure()
actions.quick=m=>configure(m)
actions.lesson=k=>configure('',catalogItems.filter(t=>lessonKey(t)===k).map(t=>t.id))
actions.selectAll=()=>{for(const id of matching)selected.add(id);updateTree()}
actions.removeBook=n=>{for(const t of catalogItems)if(bookNo(t)===+n)selected.delete(t.id);updateTree()}
actions.catalog=()=>configure('',[])
actions.clearPick=()=>{selected.clear();updateTree()}
actions.catalogBack=()=>go('catalog')
actions.pick=k=>{
 const ids=tree.get(k),all=ids.every(id=>selected.has(id))
 for(const id of ids)all?selected.delete(id):selected.add(id)
 updateTree()
}
actions.fold=(key,node)=>{
 if(query){toast('搜索时展示全部匹配结果');return}
 if(openNodes.has(key))openNodes.delete(key);else openNodes.add(key)
 drawTree()
 $('#tree button[data-id="'+key+'"]')?.focus({preventScroll:true})
}
actions.nextSetup=()=>{if(selected.size)go('setup')}
actions.option=(val,node)=>{
 const key=node.dataset.group
 if(retest&&key==='level'){
  const type=reviewType(retest[0])
  if(type==='word'&&val==='4')return toast('重练原错词请用前三档')
  if(type==='sentence'&&val!=='4')return toast('重练原错句请用第四档')
 }
 setup[key]=key==='level'?Number(val):val
 render(true)
}
