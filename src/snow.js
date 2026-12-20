// Snow ridges use normalized horizontal coordinates. Only the sky moves every frame.
;(()=>{
 'use strict'
 const edges={
  home:{hero:'.hero',statcard:'.statcard',modes:'.modes',draft:'.draft',list:'.card.list',bookinfo:'.bookinfo'},
  catalog:{tree:'.tree',other:'.other'},
  setup:{listrow:'.setbody>.card.listrow',settings:'.setbody>.card.settings'}
 }
 const random=(a,b)=>a+Math.random()*(b-a)
 const tau=2*Math.PI,N=100
 const clamp=x=>Math.max(0,Math.min(1,x))
 const smooth=x=>x*x*(3-2*x)
 let current
 function destroy(){current?.destroy();current=null}
 function update(view,christmas){
  if(!christmas||!Object.hasOwn(edges,view)){destroy();return}
  if(current?.view!==view){destroy();current=create(view)}
  current.sync()
 }
 globalThis.WinterFX={update,destroy,snapshot:()=>current?.snapshot()??null}

 // Fixed resting profile. Only a tap and its timed recovery can alter it.
 function surface(limit){
  const a=random(0,tau),b=random(0,tau),w=random(2.2,3.15)
  const profile=new Float32Array(N+1)
  let peak=0
  for(let i=0;i<=N;i++){
   const x=tau*i/N
   const taper=smooth(Math.min(1,i/5,(N-i)/5))
   profile[i]=taper*(.72+.18*Math.sin(w*x+a)+.083*Math.sin(4.6*x+b)+.036*Math.cos(7.4*x-a))
   if(profile[i]>profile[peak])peak=i
  }
  const scale=limit/profile[peak]
  for(let i=0;i<=N;i++)profile[i]*=scale
  return {profile,rest:profile.slice(),cut:new Float32Array(N+1),release:new Float32Array(N+1),dirty:false,lastPaint:-1}
 }
 // Sample the same quadratic spline as the visible SVG. Adjacent arcs
 // share tangents so only the touched part of a ridge dips.
 function altitude(p,x){
  const u=clamp((x-p.left)/p.width)*N,i=Math.round(u),a=p.profile
  const t=u-i+.5
  return a[i]+.5*((a[Math.max(0,i-1)]-a[i])*(1-t)**2+(a[Math.min(i+1,N)]-a[i])*t*t)
 }
 function ridge(p){
  const a=p.profile
  let d='M0 0 L.5 '+(-a[1]/2).toFixed(2)+' Q'
  for(let i=1;i<N;i++)d+=i+' '+(-a[i]).toFixed(2)+' '+(i+.5)+' '+(-.5*(a[i]+a[i+1])).toFixed(2)+' '
  d+='L100 0'
  p.lip.setAttribute('d',d+'Q94 1.6 83 1.1T58 1.8T34 1.4T10 1.6Q3 1.6 0 0Z')
  p.snow.setAttribute('d',d+'Q94 .3 83 -.15T58 .28T34 .1T10 .3Q3 .3 0 0Z')
 }
 // The airborne snow has no access to cards, snow profiles or touch events.
 // Keep a fixed population and wrap flakes at the viewport edges. Separate
 // layers share one paint loop to avoid extra canvases and animation timers.
 function createSnowfall(ctx,soft,ice){
  const flakes=[]
  // Cache foreground text rectangles on layout changes. Fade flakes over
  // the controls without stopping them or consulting the ridge profiles.
  const textZones=[]
  let w=0,h=0,t=0
  function resize(width,height,count){
   textZones.length=0
   if(count){
    const selectors='.mainhead,.subhead,.welcome,.firstRate,.ratecaption,.trend,.heroin button,.statcard,.section-head,.modebtn span:last-child,.listrow,.search,.tree,.settings,.draft,.bookinfo'
    for(const el of document.querySelectorAll('.wrap :is('+selectors+')')){
     const b=el.getBoundingClientRect()
     textZones.push({x0:b.left,x1:b.right,y0:b.top+scrollY,y1:b.bottom+scrollY})
    }
   }
   if(count!==flakes.length){
    flakes.length=0
    // Stagger starting heights and spread all three depth bands across
    // the screen so snow is present immediately, even near the bottom.
    const phase=Math.random()
    for(let i=0;i<count;i++){
     const near=i%3===0,mid=i%3===1
     flakes.push({
      x:width*((phase+i*.618034+random(0,.075))%1),
      y:height*(i+Math.random())/count,
      r:near?random(4.8,7.6):mid?random(2.6,4.1):random(1.4,2.45),
      speed:near?random(34,52):mid?random(23,39):random(16,29),
      alpha:near?random(.68,.9):mid?random(.64,.83):random(.52,.75),
      vx:random(-6,6),phase:random(0,tau),freq:random(.72,1.64),
      breeze:random(.63,1.23),spin:random(-.8,.8),near
     })
    }
   }else if(w&&h&&(w!==width||h!==height)){
    for(const f of flakes){f.x*=width/w;f.y*=height/h}
   }
   w=width;h=height
  }
  function draw(dt){
   t+=dt
   const gust=9*Math.sin(t*.53)+5*Math.sin(t*.193+1.7),sy=scrollY
   for(const f of flakes){
    const phase=f.freq*t+f.phase,r=f.r
    const drift=gust*f.breeze+Math.sin(phase)*11+Math.cos(phase*1.83)*4
    f.vx+=(drift-f.vx)*dt*(f.near?1.8:2.9)
    f.x+=dt*f.vx
    f.y+=f.speed*dt*(1+.13*Math.cos(.84*phase))
    if(f.y>h+r){f.y=-r;f.x=random(0,w)}
    if(f.x< -r)f.x=w+r
    else if(f.x>w+r)f.x=-r
    let fade=1
    for(const z of textZones){
     const d=Math.max(z.x0-f.x,f.x-z.x1,z.y0-f.y-sy,f.y+sy-z.y1)
     if(d<8)fade=Math.min(fade,.48+.52*clamp(d/8))
     if(fade<=.48)break
    }
    ctx.globalAlpha=fade*f.alpha*(.91+.09*Math.sin(phase))
    if(f.near){
     ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.spin*t+.3*Math.sin(phase))
     ctx.drawImage(ice,-r,-r,2*r,2*r);ctx.restore()
    }else ctx.drawImage(soft,f.x-r,f.y-r,2*r,2*r)
   }
  }
  return {resize,draw,count:()=>flakes.length}
 }
 function create(view){
  const home=view==='home',limit=home?14:7
  const layer=document.createElement('div')
  layer.className='winter-snow'
  layer.setAttribute('aria-hidden','true')
  layer.innerHTML='<canvas class="snow-fall"></canvas>'
  document.body.append(layer)
  const sky=layer.firstElementChild,ctx=sky.getContext('2d')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const modal=document.querySelector('#modal')
  const heaps=new Map(),powder=[],pieces=[]
  let bars=[],width=0,height=0,ratio,time=0,prev,frame=0,paused=false
  // Sample the undisturbed surface. Looser grains at the shoulders start
  // a beat later than the snow directly under the fingertip.
  function loosen(p,center,radius,depth){
   const left=Math.max(0,center-radius*.72),right=Math.min(N,center+radius*.72)
   const count=3+Math.min(5,Math.floor(depth*.75))
   function release(pool,n,cap,fine){
    if(pool.length+n>cap)pool.splice(0,pool.length+n-cap)
    for(let i=0;i<n;i++){
     const u=left+(right-left)*(i+random(.15,.85))/n
     const dx=(u-center)/radius,x=p.left+u*p.width/N,h=altitude(p,x)
     if(h<.3)continue
     const r=fine?random(1.2,2.7):Math.min(5,1.7+Math.sqrt(h)*random(.42,1.18))
     pool.push({
      x,y:p.top-h*random(.5,.95),r,
      brush:fine?soft:clumps[i%clumps.length],
      age:-(Math.abs(dx)*.105+random(0,.028)),life:fine?random(.43,.74):random(.51,.79),
      vx:dx*(fine?72:36)+random(-15,15),vy:fine?random(-74,-14):random(-31,21),
      drag:fine?random(5,8):8/r
     })
    }
   }
   release(pieces,count,24,false)
   release(powder,count*2,48,true)
  }
  // The raised-cosine cut describes the remaining bank only.
  function sweep(p,clientX){
   const center=clamp((clientX-p.left)/p.width)*N
   const radius=Math.min(11,Math.max(5,3750/p.width))
   const left=Math.max(0,Math.floor(center-radius)),right=Math.min(N,Math.ceil(center+radius))
   const old=altitude(p,clientX)
   if(old<.55)return
   if(!reduced.matches)loosen(p,center,radius,old)
   for(let i=left;i<=right;i++){
    const r=Math.abs(i-center)/radius
    if(r>=1)continue
    const cut=.49*(1+Math.cos(Math.PI*r))
    p.profile[i]*=1-cut
    p.cut[i]=p.rest[i]-p.profile[i]
    p.release[i]=time+2
   }
   p.dirty=true;ridge(p)
  }
  function heap(key){
   const el=document.createElement('span')
   el.className='snow-heap'
   el.dataset.pile=key
   el.innerHTML='<svg viewBox="0 0 100 1" preserveAspectRatio="none"><path/><path fill="url(#powder-'+key+')"/><defs><linearGradient id="powder-'+key+'" x2="0" y2="1"><stop offset="0.4" stop-color="white"/><stop offset="1" stop-color="#ecf7ff"/></linearGradient></defs></svg>'
   layer.append(el)
   const [lip,snow]=el.firstElementChild.children
   const p={...surface(limit),el,lip,snow,width:0}
   ridge(p)
   // Do not capture a swipe, select the underlying lesson or move a checkbox.
   let down,dragged
   el.addEventListener('pointerdown',e=>{down=e;dragged=false})
   el.addEventListener('pointermove',e=>{
    if(down&&Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>7)dragged=true
   })
   el.addEventListener('pointercancel',()=>{down=null;dragged=true})
   el.addEventListener('pointerup',()=>{down=null})
   el.addEventListener('click',e=>{
    e.stopPropagation()
    e.preventDefault()
    if(!dragged&&p.width)sweep(p,e.clientX)
   })
   return p
  }
  function measure(){
   const w=document.documentElement.clientWidth
   const h=Math.max(1,Math.min(innerHeight,...bars.map(el=>el.getBoundingClientRect().top)))
   const dpr=Math.min(window.devicePixelRatio||1,1.75)
   const resize=w!==width||h!==height||ratio!==dpr
   if(resize){
    width=w;height=h;ratio=dpr
    sky.style.width=width+'px';sky.style.height=height+'px'
    sky.width=Math.ceil(w*dpr);sky.height=Math.ceil(h*dpr)
    ctx.scale(dpr,dpr)
   }
   for(const p of heaps.values()){
    const rect=p.card.getBoundingClientRect()
    p.left=rect.left+14;p.width=Math.max(0,rect.width-28)
    p.top=rect.top+scrollY
    p.el.hidden=!p.width
    Object.assign(p.el.style,{height:(limit+7)+'px',top:(p.top-limit-2)+'px',left:p.left+'px',width:p.width+'px'})
   }
   const count=reduced.matches?0:(w<600?64:96)/(home?1:2)
   skyDrift.resize(w,h,count)
   if(resize||!count){
    powder.length=pieces.length=0
    ctx.clearRect(0,0,width,height)
   }
  }

  // Recover only the portion the user touched. No flake, density or
  // scroll position influences the shape or the duration of recovery.
  function restore(p){
   if(!p.dirty||time-p.lastPaint<.075)return
   let changing=false,waiting=false
   for(let i=1;i<N;i++){
    const release=p.release[i]
    if(!release)continue
    if(release>time){waiting=true;continue}
    const t=clamp((time-release)/8)
    p.profile[i]=p.rest[i]-p.cut[i]*(1-smooth(t))
    if(t===1)p.release[i]=0
    else waiting=true
    changing=true
   }
   p.dirty=waiting
   if(changing){ridge(p);p.lastPaint=time}
  }

  // Reuse two small, pre-painted brushes even at higher densities.
  function brush(crystal){
   const c=document.createElement('canvas')
   c.width=c.height=32
   const g=c.getContext('2d')
   g.translate(16,16)
   const grad=g.createRadialGradient(0,0,1,0,0,16)
   grad.addColorStop(0,'#fff')
   grad.addColorStop(.36,crystal?'#ecf6ff8a':'#f3faff')
   grad.addColorStop(.72,crystal?'#7eafd54f':'#accee293')
   grad.addColorStop(1,'#9dbddb00')
   g.fillStyle=grad;g.fillRect(-16,-16,32,32)
   if(crystal){
    g.beginPath()
    for(let i=0;i<6;i++){
     g.moveTo(0,0);g.lineTo(0,13)
     g.moveTo(-3.3,10.6);g.lineTo(0,7);g.lineTo(3.3,10.6)
     g.rotate(tau/6)
    }
    g.lineCap='round';g.strokeStyle='#79a9d28c';g.lineWidth=4.4;g.stroke()
    g.strokeStyle='#fff';g.lineWidth=2.8;g.stroke()
   }
   return c
  }
  const soft=brush(false),ice=brush(true)
  const skyDrift=createSnowfall(ctx,soft,ice)
  // Prepaint a few compact, knobbly silhouettes. Their proportions stay
  // fixed throughout the fall, including the last few translucent frames.
  function clump(){
   const c=document.createElement('canvas')
   c.width=c.height=32
   const g=c.getContext('2d'),shade=g.createLinearGradient(0,4,0,30)
   shade.addColorStop(0,'white');shade.addColorStop(.5,'#f6fcff');shade.addColorStop(1,'#b7d6ef')
   g.beginPath()
   g.arc(16,16,7,0,tau)
   for(let i=0;i<6;i++){
    const a=i*tau/6+random(-.23,.23),d=random(5,8)
    const x=16+d*Math.cos(a),y=16+d*Math.sin(a),r=random(5.5,7.6)
    g.moveTo(x+r,y);g.arc(x,y,r,0,tau)
   }
   g.lineWidth=3;g.strokeStyle='#94bce0';g.stroke()
   g.fillStyle=shade;g.fill()
   return c
  }
  const clumps=Array.from({length:4},clump)
  function fall(pool,dt,gust,sy){
   for(let i=pool.length-1;i>=0;i--){
    const q=pool[i]
    q.age+=dt
    if(q.age>=q.life){pool.splice(i,1);continue}
    // Same gravity for both sizes. Finer snow follows the breeze more
    // closely and falls at a lower terminal speed.
    if(q.age>0){
     const t=Math.min(dt,q.age)
     q.vx+=(gust-q.vx)*q.drag*t
     q.vy+=(680-q.vy*q.drag)*t
     q.x+=q.vx*t;q.y+=q.vy*t
    }
    ctx.globalAlpha=smooth(clamp((q.life-q.age)/.3))
    ctx.drawImage(q.brush,q.x-q.r,q.y-sy-q.r,2*q.r,2*q.r)
   }
  }
  function step(now){
   frame=requestAnimationFrame(step)
   if(prev!=null&&now-prev<15.5)return
   const dt=prev==null?0:Math.min(.06,(now-prev)/1000)
   time+=dt;prev=now
   const sy=scrollY
   ctx.clearRect(0,0,width,height)
   skyDrift.draw(dt)
   for(const p of heaps.values())restore(p)
   const gust=pieces.length||powder.length?6*Math.sin(time*.53):0
   if(pieces.length)fall(pieces,dt,gust,sy)
   if(powder.length)fall(powder,dt,gust,sy)
  }
  function resume(){
   cancelAnimationFrame(frame)
   frame=0;prev=undefined
   if(!paused&&!document.hidden&&!reduced.matches&&!modal?.open)frame=requestAnimationFrame(step)
  }
  function motion(){measure();resume()}
  function hide(){paused=true;resume()}
  function show(){paused=false;motion()}
  const sizes=new ResizeObserver(measure)
  const dialog=new MutationObserver(resume)
  if(modal)dialog.observe(modal,{attributes:true,attributeFilter:['open']})
  document.addEventListener('visibilitychange',resume)
  window.addEventListener('resize',measure)
  window.addEventListener('pagehide',hide)
  window.addEventListener('pageshow',show)
  reduced.addEventListener('change',motion)
  function sync(){
   sizes.disconnect()
   const root=document.querySelector('.wrap.'+view)
   const keys=new Set()
   for(const [key,selector] of Object.entries(edges[view])){
    const card=root.querySelector(selector)
    if(!card)continue
    keys.add(key)
    const p=heaps.get(key)||heap(key)
    p.card=card;heaps.set(key,p);sizes.observe(card)
   }
   for(const [key,p] of heaps)if(!keys.has(key)){p.el.remove();heaps.delete(key)}
   bars=[...root.querySelectorAll('nav,.selectionbar,.actionsbar')]
   for(const el of [root,...bars])sizes.observe(el)
   motion()
  }
  function dispose(){
   cancelAnimationFrame(frame)
   sizes.disconnect();dialog.disconnect()
   document.removeEventListener('visibilitychange',resume)
   window.removeEventListener('resize',measure)
   window.removeEventListener('pagehide',hide)
   window.removeEventListener('pageshow',show)
   reduced.removeEventListener('change',motion)
   layer.remove()
  }
  function snapshot(){
   return {view,running:!!frame,reduced:reduced.matches,flakes:skyDrift.count(),bursts:powder.length,chunks:pieces.length,
    heaps:[...heaps].map(([key,p])=>({key,depth:Math.max(...p.profile),cooling:p.release.some(t=>t>time),profile:Array.from(p.profile)}))}
  }
  return {view,sync,destroy:dispose,snapshot}
 }
})()
