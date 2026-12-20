const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
require('../src/engine.js')
require('../src/materials.js')
const {parse,compile,prepare}=globalThis.Materials
const sample=prepare(require('../examples/demo.json'))
const data=compile(sample)
const template=prepare(require('../examples/template.json'))
const {generate,judge,align}=globalThis.Engine
test('内置资料覆盖马原三个部分并沿用原来的高中练习 ID',()=>{
 assert.equal(data.length,18)
 assert.equal(new Set(data.map(t=>t.id)).size,18)
 const university=data.filter(t=>t.subject==='大学马原')
 assert.equal(university.length,12)
 assert.deepEqual([...new Set(university.map(t=>t.lessonTitle))],['马克思主义哲学','马克思主义政治经济学','科学社会主义'])
 assert.deepEqual(data.slice(12).map(t=>t.id),Array.from({length:6},(_,i)=>'demo-'+(i+1)))
 assert.deepEqual(generate(data[0],1,0).map(p=>p.answer),['同一性','斗争性'])
 for(const [a,b] of [['事实','意见'],['同一性','斗争性'],['具体劳动','抽象劳动'],['相对剩余价值','绝对剩余价值'],['使用价值','价值']]){
  assert.equal(judge(a,b),'wrong')
  assert.equal(judge(b,a),'wrong')
 }
})
test('文档内可复制的 JSON、模板、最简资料和 UTF-8 BOM',()=>{
 const md=fs.readFileSync(require('node:path').join(__dirname,'../MATERIALS.md'),'utf8')
 const examples=[...md.matchAll(/```json\n([\s\S]+?)\n```/g)]
 assert.equal(examples.length,2)
 for(const [,raw] of examples)assert.ok(compile(parse(raw))[0].core.length)
 const [t]=compile(parse('\uFEFF'+examples[0][1]))
 assert.deepEqual(generate(t,1,0).map(p=>p.answer),['同一性','斗争性'])
 assert.equal(t.question,'请复述「矛盾的基本属性」的主要内容。')
 assert.equal(t.subject,'马原期末复习')
 assert.equal(template.items.length,2)
 const [a]=compile(template)
 assert.equal(judge('指导行动','指引行动',a.aliases),'near')
 assert.ok(align(a,a.text.replace(a.skip[0],'')).every(x=>x.status==='exact'))
})
test('按文件隔离 ID、按首次出现的顺序分组、支持多专题和长目录',()=>{
 const pack=prepare({name:'随堂复习',items:Array.from({length:30},(_,i)=>({
  title:'第'+i+'条',text:'每一条都提供完整正文。',core:['完整'],subject:'学科'+Math.floor(i/15),chapter:'章'+i
 }))})
 const a=compile(pack,'one'),b=compile(pack,'two')
 assert.equal(a[14].lesson,15);assert.equal(a[15].lesson,1)
 assert.equal(a[15].book,2);assert.notEqual(a[0].id,b[0].id)
 assert.deepEqual(prepare(pack),pack)
})
test('拒绝错文件、重叠字段、无效词、重复 ID、意外的指令字段',()=>{
 const item={id:'a',title:'练习',text:'这是一项新的练习。',core:['练习']}
 const trial=d=>()=>prepare({name:'样例',items:[item,{...item,id:'b',...d}]})
 assert.throws(()=>parse('{'),/JSON/)
 assert.throws(()=>parse('{"format":"politics-recall-demo/1"}'),/学习记录/)
 assert.throws(()=>prepare({name:'笔记',items:[]}),/items/)
 for(const [data,err] of [[{id:'a'},/重复/],[{title:''},/title/],[{core:[]},/core/],[{core:'练习'},/core/],
  [{core:['练习','新的练习']},/重叠/],[{focus:['缺词']},/focus/],[{deep:['外来词']},/deep/],
  [{skip:['新的练习']},/可考正文/],[{text:'练习与练习',skip:['练习']},/唯一/],
  [{aliases:{练习:'错误格式'}},/aliases/],[{onload:'none'},/不认识字段/],[{id:'constructor'},/id/]]){
   assert.throws(trial(data),err)
 }
})
test('三档挖空分别跑 100 次，核对位置、必挖词与逐句评分',()=>{
 for(const t of [...data,...compile(template)]){
  for(let seed=0;seed<100;seed++)for(const level of [1,2,3]){
   const parts=generate(t,level,seed)
   if(level>1&&t.id.startsWith("my-"))assert.ok(parts.reduce((s,x)=>s+x.answer.length,0)>generate(t,level-1,seed).reduce((s,x)=>s+x.answer.length,0),t.id)
   assert.ok(t.core.every(v=>parts.some(p=>p.answer===v)))
   let end=0
   for(const p of parts){
    assert.ok(p.start>=end&&p.answer===t.text.slice(p.start,p.end))
    assert.equal(judge(p.answer,p.answer,t.aliases),'exact')
    assert.equal(judge(p.answer,'',t.aliases),'wrong')
    end=p.end
   }
  }
  assert.ok(align(t,t.text).every(r=>r.status==='exact'))
 }
})
test('构建只含示例数据和内联素材，无外部文件、配对或网络入口',()=>{
 const html=fs.readFileSync(require('node:path').join(__dirname,'../dist/index.html'),'utf8')
 const json=html.split('const BOOK=')[1].split(', ICONS=')[0]
 assert.deepEqual(JSON.parse(json),data)
 assert.equal(html.includes('const DEFAULT_NAME='+JSON.stringify(sample.name)),true)
 assert.equal(html.includes('TEMPLATE='+JSON.stringify(require('../examples/template.json'))),true)
 assert.ok(html.includes('更换资料'))
 assert.ok(html.includes("connect-src 'none'"))
 assert.ok(html.includes('Lucide Icons and Contributors'))
 const art=JSON.parse(html.split('const ART=')[1].split(';\n// The artwork')[0])
 assert.equal(Object.keys(art).length,24)
 for(const key of Object.keys(art)){
  const bytes=fs.readFileSync(require('node:path').join(__dirname,'../assets/mascot',key+'.webp'))
  assert.equal(art[key],'data:image/webp;base64,'+bytes.toString('base64'))
 }
 for(const pose of ['hello','write','mask','read','flash','trophy','heart','wave','rest']){
  assert.ok(art['daily-'+pose]&&art['christmas-'+pose])
  assert.notEqual(art['daily-'+pose],art['christmas-'+pose])
 }
 assert.doesNotMatch(html,/fetch\s*\(|WebSocket\s*\(|practice-lan|<script[^>]+src\s*=|(?:src|href)=["']https?:|@import|politics-philosophy-v1/i)
})
