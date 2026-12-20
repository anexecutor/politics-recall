const fs=require('node:fs'), path=require('node:path'),vm=require('node:vm')
const startDir=process.cwd()
process.chdir(__dirname)
const read=name=>fs.readFileSync(name,'utf8').replace(/^\uFEFF/,'')
require('./src/engine.js')
require('./src/materials.js')
const label='小奶娃陪伴版'
function load(file){
 try{return Materials.parse(read(file))}
 catch(e){console.error(file+' · '+e.message);process.exit(1)}
}
if(process.argv[2]==='--check'){
 const file=process.argv[3]
 if(!file){console.error('用法：node build.cjs --check 文件路径');process.exit(1)}
 const pack=load(path.resolve(startDir,file))
 console.log(pack.name,pack.items.length+' 个知识点，格式检查通过')
 process.exit(0)
}
const builtin=load('examples/demo.json')
const data=Materials.compile(builtin)
const template=JSON.parse(read('examples/template.json'))
Materials.prepare(template)
const safe=o=>JSON.stringify(o).replace(/</g,'\\u003c')
const art=require('./src/art.cjs')()
const code=['engine','materials','store','app','skin','snow','study','library','backup','decks','events'].map(n=>read('src/'+n+'.js')).join('\n;\n')
const css=['app','skin','snow','launch'].map(n=>read('src/'+n+'.css')).join('\n')
const boot=`'use strict';\nconst ART=${safe(art)};\n${read('src/launch.js')}`
// All icon names, including those in per-mode maps, are literals in the client.
const icons=Object.fromEntries(Object.entries(JSON.parse(read('src/icons.json'))).filter(([name])=>code.includes(name)))
const bundled=`'use strict';\nconst BOOK=${safe(data)}, ICONS=${safe(icons)};\nconst DEFAULT_NAME=${safe(builtin.name)}, TEMPLATE=${safe(template)};\n${code}`
new vm.Script(boot)
new vm.Script(bundled)
const text=`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#fff5f8">
<meta name="format-detection" content="telephone=no">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'">
<title>政治背默 · ${label}</title>
<!-- ${read('src/lucide-LICENSE.txt').replaceAll('--','—')} -->
<style>${css}</style>
</head>
<body>
<main id="app"><div style="margin:12vh auto;max-width:450px;padding:2rem"><h1>政治背默</h1><p>正在打开${label}…</p><p>请用支持 JavaScript 的浏览器或本地 HTML 查看器打开这个文件。</p></div></main>
<dialog id="modal"></dialog>
<div id="toast" role="status" aria-live="polite"></div>
<script>${boot.replace(/<\/script/gi,'<\\/script')}</script>
<script>${bundled.replace(/<\/script/gi,'<\\/script')}</script>
</body>
</html>`
const output=path.join('dist','index.html')
fs.mkdirSync('dist',{recursive:true})
fs.writeFileSync(output,text,'utf8')
console.log(output,data.length+' examples',Buffer.byteLength(text),'bytes')
