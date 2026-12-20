// Only the approved file names below can enter the browser bundle.
'use strict'
const fs=require('node:fs'), path=require('node:path')
const poses=['hello','write','mask','read','flash','trophy','heart','wave','rest']
const decorations=['love','shine','book','bells','candy','bauble']
const names=['daily','christmas'].flatMap(tag=>poses.map(p=>tag+'-'+p))
  .concat(decorations.map(n=>'decor-'+n))
module.exports=function artwork(){
 return Object.fromEntries(names.map(name=>{
  const image=fs.readFileSync(path.join(__dirname,'../assets/mascot',name+'.webp'))
  if(image.toString('ascii',8,12)!=='WEBP')throw Error('Expected a WebP for '+name)
  return [name,'data:image/webp;base64,'+image.toString('base64')]
 }))
}
