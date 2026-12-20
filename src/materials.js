// Data-only exchange format shared by the browser and the command-line builder.
;(() => {
 'use strict'
 const E=globalThis.Engine
 const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
 const forbidden=['__proto__','constructor','prototype']
 const fail=msg=>{throw new Error(msg)}
 const fields=['id','subject','chapter','section','title','text','question','core','focus','deep','skip','aliases']
 function keys(record,allowed,prefix){
  const extra=Object.keys(record).find(k=>!allowed.includes(k))
  if(extra)fail(prefix+'不认识字段「'+extra.slice(0,50)+'」')
 }
 function label(v,where,max,lines=false){
  if(typeof v!=='string'||!v.trim())fail(where+' 请填写非空文字')
  const s=v.trim().replace(/\r\n?/g,'\n')
  if(s.length>max)fail(where+' 最多 '+max+' 个字符')
  if((!lines&&s.includes('\n'))||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s))fail(where+' 请检查换行或控制字符')
  return s
 }
 function parse(raw){
  let data
  try{data=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{fail('JSON 解析失败，请检查双引号、逗号、换行和括号')}
  return prepare(data)
 }
 function prepare(data){
  if(data?.format==='politics-recall-demo/1'||data?.drafts)fail('这是学习记录，请在「我的 → 导入备份」中打开')
  if(!obj(data))fail('文件最外层请用带 name 和 items 的对象')
  keys(data,['name','items'],'')
  const name=label(data.name,'name',48)
  if(!Array.isArray(data.items)||!data.items.length)fail('items 请至少放入一条背诵材料')
  const used=new Set()
  const items=data.items.map((v,i)=>{
   const row='第 '+(i+1)+' 条 · '
   if(!obj(v))fail(row+'每条材料都要用对象表示')
   keys(v,fields,row)
   const id=v.id===undefined?'item-'+(i+1):label(v.id,row+'id',64)
   if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(id)||forbidden.includes(id))fail(row+'id 请用字母或数字开头，可包含短横线、下划线')
   if(used.has(id))fail(row+'id「'+id+'」重复')
   used.add(id)
   const val=(k,max,alt)=>v[k]===undefined&&alt!==undefined?alt:label(v[k],row+k,max)
   const subject=val('subject',48,name),chapter=val('chapter',80,'综合复习')
   const section=val('section',80,chapter),title=val('title',100)
   const text=label(v.text,row+'text',9000,true),question=val('question',200,'请复述「'+title+'」的主要内容。')
   function words(k,source){
    const a=v[k]===undefined?[]:v[k]
    if(!Array.isArray(a)||(!a.length&&k==='core'))fail(row+k+' 请用数组填写'+(k==='core'?'至少一个核心词':''))
    const list=a.map((w,j)=>{
     const s=label(w,row+k+' 第 '+(j+1)+' 项',k==='skip'?9000:300)
     if(!E.normalize(s)||/[|｜]/.test(s))fail(row+k+' 请填有意义的原文片段，不含竖线')
     if(!source.includes(s))fail(row+k+'「'+s.slice(0,30)+'」在可考正文中找不到')
     return s
    })
    if(new Set(list).size!==list.length)fail(row+k+' 内有重复项')
    return list
   }
   const skip=words('skip',text)
   let source=text
   for(const w of skip){
    if(text.indexOf(w)!==text.lastIndexOf(w)||!source.includes(w))fail(row+'skip 需要唯一、互不重叠的原文片段')
    source=source.replace(w,'\u0000'.repeat(w.length))
   }
   const core=words('core',source),focus=words('focus',source),deep=words('deep',source)
   const aliases={}
   if(v.aliases!==undefined){
    if(!obj(v.aliases))fail(row+'aliases 请用对象列出认可答案')
    for(const key of Object.keys(v.aliases).sort()){
     const variants=v.aliases[key]
     if(forbidden.includes(key)||!E.normalize(key)||/[=＝|\r\n｜]/.test(key)||!source.includes(key))fail(row+'aliases 的原词应出现在可考正文中')
     if(!Array.isArray(variants)||!variants.length)fail(row+'aliases 每个原词后需列出认可答案数组')
     aliases[key]=variants.map(x=>{
      const w=label(x,row+'aliases',300)
      if(!E.normalize(w)||/[|｜=＝]/.test(w))fail(row+'aliases 请检查认可答案')
      return w
     })
    }
   }
   const item={id,subject,chapter,section,title,text,question,core,focus,deep,skip,aliases}
   const parts=E.generate(item,1,0)
   const missing=core.find(w=>!parts.some(p=>p.answer===w))
   if(missing)fail(row+'core「'+missing+'」与其他必挖词重叠')
   if(!E.sentences(item).length)fail(row+'请保留可以默写的正文')
   return item
  })
  return {name,items}
 }
 // Display numbers are derived from the order, never used as progress keys.
 function compile(pack,key=''){
  const subjects=new Map()
  const index=(map,title)=>{
   if(!map.has(title))map.set(title,{n:map.size+1,children:new Map()})
   return map.get(title)
  }
  return pack.items.map(({id,subject,chapter,section,...rest},i)=>{
   const volume=index(subjects,subject),lesson=index(volume.children,chapter),frame=index(lesson.children,section)
   return {...rest,id:key?key+':'+id:id,subject,book:volume.n,unit:0,unitTitle:'',lesson:lesson.n,lessonTitle:chapter,
     frameIndex:frame.n,frame:section,page:i+1,quotes:[]}
  })
 }
 globalThis.Materials={parse,prepare,compile}
})()
