// Appearance is local to this device. Old backups have no christmas key.
const winterOn=()=>state?.prefs?.christmas===true
const outfit=()=>winterOn()?'christmas':'daily'
const toy=(name,cls='')=>`<img class="mascot ${cls}" data-pose="${name}" data-outfit="${outfit()}" alt="" draggable="false" src="${ART[outfit()+'-'+name]}">`
const trinket=(name,cls='')=>`<img aria-hidden="true" draggable="false" class="trinket ${cls}" alt="" src="${ART['decor-'+name]}">`
const wishes=[
 '一起背完这小节吧！','慢慢来，我陪你呀。','今天也给你一颗星！',
 '先背一句试试看？','你来啦，比个心！','一点点进步也很棒！',
 '背书搭子报到！','同桌，给我留个位！','来击掌，啪！',
 '你背，我来翻页。','这次换你当老师！','我坐好啦，开讲吧！',
 '这句好长，分两口！','逗号这儿歇一歇。','这页真绕，咱慢点。',
 '卡住就瞄一眼嘛。','想不起来也没事。','要不换句短的？',
 '今天从哪页开始呀？','先挑个眼熟的？','合上书，猜猜下句？',
 '量变嘛，不着急。','矛盾又来串门啦！','哲学家也会打盹吧？',
 '喝口水，咕嘟！','伸个懒腰，嘿咻！','歇会儿？我守着书。',
 '眨眨眼，看看远处。','呼，肩膀放松点。','一起发会儿呆？',
 '给你画朵小红花！','悄悄给你鼓个掌。','今天也站你这边！',
 '我有糖，分你一颗！','和你背书真开心！','送你一个小抱抱。'
]
const winterWishes=[...wishes,
 '分你一片小雪花！','今天也要暖暖的！','铃铛响啦，叮叮！',
 '来杯热可可？','围巾分你一半。','搓搓手，暖和啦！',
 '雪人也来旁听啦！','圣诞袜里塞点啥？','平安果，咱俩分！',
 '雪橇停在书页上。','糖杖借你当书签！','小鹿，等我背完！'
]
const wishKey='politics-recall-demo-wishes',wishLimit=5
let wishPool,wishBag=[],recentWishes=[]
try{
 const saved=JSON.parse(localStorage.getItem(wishKey))
 if(Array.isArray(saved))recentWishes=saved.slice(-wishLimit).filter(line=>winterWishes.includes(line))
}catch{} // Local files may have no storage access.
function nextWish(){
 const pool=winterOn()?winterWishes:wishes
 // Start a new bag on outfit changes, but keep recent lines out of the first draws.
 if(wishPool!==pool||!wishBag.length){
  wishPool=pool
  wishBag=pool.slice()
 }
 const available=wishBag.filter(line=>!recentWishes.includes(line))
 const line=available[Math.floor(Math.random()*available.length)]
 wishBag.splice(wishBag.indexOf(line),1)
 recentWishes.push(line)
 if(recentWishes.length>wishLimit)recentWishes.shift()
 try{localStorage.setItem(wishKey,JSON.stringify(recentWishes))}catch{}
 return line
}
actions.encourage=()=>{
 const hero=$('.hero'),msg=hero?.querySelector('.welcome')
 if(!msg)return
 msg.textContent=nextWish()
 // A single, short response. Don't accumulate animations when tapped repeatedly.
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const gem=hero.querySelector('.hero-gem')
  for(const el of [gem,msg]){
   el.getAnimations?.().forEach(a=>a.cancel())
   el.animate?.(el===msg?[{opacity:.25},{opacity:1}]:[{transform:'translateY(0)'},{transform:'translateY(-6px) rotate(9deg)'},{transform:'translateY(0)'}],{duration:340,easing:'ease-out'})
  }
 }
}
function clouds(){
 // Clusters of lit, softly shaded cream clouds sit behind the hero and controls.
 return `<div class="clouds" aria-hidden="true">${[
 [8,33,14],[18,23,21],[24,30,16],[33,32,6],[42,31,20],[51,23,26],[58,25,19],
 [67,28,8],[77,26,14],[84,32,19],[94,33,27],[0,28,28],[56,29,7],[79,19,10],[92,26,16]
 ].map(([x,w,h],i)=>`<i class="${i>10?'near':''}" style="left:${x-w/2}%;width:${w}%;bottom:${h}%;"></i>`).join('')}</div>`
}
// Each bulb hangs from the tangent of the same shallow quadratic as the cord.
function fairyLights(){
 if(!winterOn())return ''
 const compact=view!=='home'
 const span=120,height=14,bulbs=[]
 for(let i=0;i<18;i++){
   const t=((i%6)+.5)/6, x=(Math.floor(i/6)+t)*span
   const y=4+4*height*t*(1-t)
   bulbs.push(`<g transform="translate(${x.toFixed(2)},${y.toFixed(2)}) rotate(${Math.round((t-.5)*40)})">
    <path d="M0 -1v5" stroke="#795b47" stroke-width="1.3"/><rect x="-2.4" y="2" width="4.8" height="3.8" rx="1.2" fill="#96775d"/>
    <g class="little-light" style="--bulb:${['#ffc23b','#fe5167','#5fc89c','#ff83b2'][i%4]};--delay:-${(i*1.19%3.6).toFixed(2)}s">
    <ellipse cy="8.6" rx="3.8" ry="5.1" fill="currentColor" stroke="#fff7ed" stroke-width=".7"/>
    <ellipse cx="-1" cy="7.4" rx="1.25" ry="2" fill="#fffbe7" opacity=".88"/>
    </g></g>`)
 }
 const strand=`<svg class="fairylights" viewBox="0 0 360 35" preserveAspectRatio="none"><path d="M0 4 Q60 32 120 4 Q180 32 240 4 Q300 32 360 4" fill="none" stroke="#526e5e" stroke-width="1.35" stroke-linecap="round"/>${bulbs.join('')}</svg>`
 return `<div aria-hidden="true" class="festoon ${compact?'compact':''}">${strand}${strand}</div>`
}
function homeArt(){
 return `${clouds()}${trinket('love','hero-gem')}${trinket('shine','star-one')}${trinket('shine','star-two')}
 ${winterOn()?trinket('bells','hero-bells')+trinket('candy','hero-cane'):''}
 ${b('encourage',toy('hello'),'hero-friend','','aria-label="点点小奶娃，听一句鼓励"')}`
}
function wardrobe(){
 return sec('外观与个性化')+`<div class="card clothes">
 <label class="festive-toggle" for="christmas"><span class="toy-stage">${toy('wave')}</span>
 <span class="grow"><b>圣诞模式</b><small>${winterOn()?'已换圣诞装，点点积雪吧。':'给小奶娃换上圣诞装，让页面飘起小雪。'}</small></span>
 <input id="christmas" aria-label="圣诞模式" role="switch" type="checkbox" ${winterOn()?'checked':''}></label>
 </div>`
}
function buddyStrip(pose,saying,detail=''){
 return `<div class="buddy-line"><span class="toy-stage">${toy(pose)}</span>
 <div class="grow"><b>${esc(saying)}</b>${detail?'<small>'+esc(detail)+'</small>':''}</div></div>`
}
function resultBuddy(r,missed){
 if(r.opt.mode==='write'){
   if(r.firstRate===100 && r.finalRate===100 && r.credit===r.n)return buddyStrip('trophy','全对啦，今天的小奖杯归你！')
   if(r.finalRate===100)return buddyStrip('trophy','每一处都答对了，真棒！')
   return buddyStrip('heart',r.finalRate>=80?'就差一点点，再试一次吧。':'慢慢来，先复习一小段。')
 }
 if(r.opt.mode==='mask'&&missed.length)return buddyStrip('heart','再见面时，我们一起多背一次。')
 return buddyStrip('wave','今天又多学了一点！')
}
function reviewBuddy(list){
 if(reviewFilter==='mastered')return buddyStrip(list.length?'trophy':'wave',list.length?'这些考点已经很熟啦！':'期待你的第一座奖杯！')
 if(list.length)return buddyStrip('heart','一起把它们记牢吧。','从最常出错的考点开始练习。')
 return buddyStrip(stat.history.length?'trophy':'wave',stat.history.length?'今天没有待复习的考点啦！':'你好呀，我在这里陪你复习。')
}
function chooserBuddy(){
 if(!winterOn())return ''
 const setupPage=view==='setup'
 return `<div class="selection-toy" aria-hidden="true">${toy(setupPage?'write':'read')}${trinket(setupPage?'candy':'bauble')}</div>`
}
