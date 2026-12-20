// The artwork is already in the file. Paint before parsing the book and opening storage.
const opening=(()=>{
 const screen=document.createElement('section')
 screen.id='splash'
 screen.innerHTML=`<div class="greeting"><b>政治背默</b>　示例版</div>
 <div class="runway"><div role="progressbar" aria-label="打开示例版" aria-valuenow="0"><div class="juice"></div>
 <img class="resting" alt="" src="${ART['daily-rest']}">
 <img class="charm" alt="" src="${ART['decor-love']}">
 <img class="glint" alt="" src="${ART['decor-shine']}">
 </div></div>
 <div class="launch-info"><span role="status">正在打开题库…</span><b>0%</b></div>
 <button type="button" hidden>轻点进入</button>`
 document.body.prepend(screen)
 const bar=screen.querySelector('[role=progressbar]'),fill=bar.firstChild
 const status=screen.querySelector('[role=status]'),skip=screen.querySelector('button')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let frame,timer,value=0,goal=24,last=performance.now()
 function close(){
  cancelAnimationFrame(frame);clearTimeout(timer)
  window.removeEventListener('error',close)
  screen.remove()
 }
 function draw(t){
  value=Math.min(goal,value+Math.max(0,Math.min(6,(t-last)/11)))
  last=t
  fill.style.width=value+'%'
  const n=Math.floor(value)
  bar.setAttribute('aria-valuenow',n)
  screen.querySelector('.launch-info b').textContent=n+'%'
  if(n===100){status.textContent='准备好啦！';clearTimeout(timer);timer=setTimeout(close,210)}
  else if(value<goal)frame=requestAnimationFrame(draw)
 }
 function stage(n,label){
  goal=n;status.textContent=label
  cancelAnimationFrame(frame)
  if(reduced){value=goal;draw(last)}
  else frame=requestAnimationFrame(draw)
 }
 window.addEventListener('error',close)
 stage(goal,status.textContent)
 return {stage,close,ready(festive){
   if(reduced||document.hidden)return close()
   if(festive)bar.querySelector('.resting').src=ART['christmas-rest']
   stage(100,'小奶娃来啦！')
   skip.hidden=false
   screen.onclick=close
   timer=setTimeout(close,1650)
 }}
})()
