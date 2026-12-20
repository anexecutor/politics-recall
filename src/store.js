;(() => {
  'use strict'
  const name = 'politics-recall-public-demo-v1'
  const empty = () => ({version:1,drafts:{},history:{},edits:{},prefs:{}})
  const stringify = JSON.stringify
  const clone = x => JSON.parse(stringify(x))
  const dict = x => x !== null && typeof x === 'object' && !Array.isArray(x)
  const validTime = n => Number.isFinite(n) && n >= 0
  const unsafe = new Set(['__proto__','prototype','constructor'])
  const fail = () => {throw Error('记录格式或版本不正确，未导入。')}
  function checkKeys(node, depth=0) {
    if (depth > 60) fail()
    if (node !== null && typeof node === 'object') {
      for (const key of Object.keys(node)) {
        if (unsafe.has(key)) fail()
        checkKeys(node[key],depth+1)
      }
    }
  }
  function check(s) {
    if (!dict(s) || s.version !== 1 || !dict(s.prefs)) fail()
    checkKeys(s)
    for (const kind of ['history','drafts','edits']) {
      if (!dict(s[kind])) fail()
      for (const [id,r] of Object.entries(s[kind])) {
        if (!id || !dict(r) || r.id !== id || !validTime(r.updated)) fail()
        if (r._v !== undefined && (!dict(r._v) ||
          Object.values(r._v).some(n=>!Number.isSafeInteger(n) || n < 1))) fail()
        if (kind === 'edits') {
          if (!r.deleted && !dict(r.item)) fail()
          if (r.variants !== undefined && (!Array.isArray(r.variants) ||
            r.variants.some(v=>!dict(v) || !dict(v.item) || !validTime(v.updated)))) fail()
        }
      }
    }
  }
  // Stable equality is independent of insertion order, including after JSON import.
  function canonical(value) {
    return stringify(value,(_,v)=>dict(v) ?
      Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v)
  }
  function fingerprint(text) {
    let h=2166136261, j=5381
    for (let i=0;i<text.length;i++) {
      h=Math.imul(h^text.charCodeAt(i),16777619)
      j=Math.imul(j,33)^text.charCodeAt(i)
    }
    return (h>>>0).toString(36)+(j>>>0).toString(36)
  }
  // Each writer increments its own component. A record supersedes another
  // only when it has seen all of the other's revisions.
  function ahead(a,b) {
    const av=a._v, bv=b._v
    return av && bv &&
      Object.keys(bv).every(k=>(av[k]||0)>=bv[k]) &&
      Object.keys(av).some(k=>av[k]>(bv[k]||0))
  }
  function join(a={},b={}) {
    const result={...a}
    for (const k of Object.keys(b)) result[k]=Math.max(result[k]||0,b[k])
    return result
  }
  function later(a,b) {
    return a.updated===b.updated ? canonical(a)>canonical(b) : a.updated>b.updated
  }
  function variants(a,b) {
    const all=new Map()
    for (const v of [...(a.variants||[]),...(b.variants||[]),b]) {
      if (!v.deleted && v.item) {
        const key=canonical(v.item)
        if (!all.has(key) || all.get(key).updated<v.updated) all.set(key,{item:v.item,updated:v.updated})
      }
    }
    if (!a.deleted) all.delete(canonical(a.item))
    return [...all.values()].sort((x,y)=>later(x,y)?-1:1)
  }
  function merge(local,incoming) {
    check(local)
    check(incoming)
    const result=empty(), copies=[]
    result.prefs={...incoming.prefs,...local.prefs}
    if(local.packs||incoming.packs){
      result.packs={...local.packs}
      for(const [key,pack] of Object.entries(incoming.packs||{})){
        if(!/^p[a-z0-9-]+$/.test(key))fail()
        if(result.packs[key]&&canonical(result.packs[key])!==canonical(pack))fail()
        result.packs[key]=pack
      }
    }
    for (const kind of ['drafts','history','edits']) {
      const table=result[kind]
      for (const id of new Set([...Object.keys(local[kind]),...Object.keys(incoming[kind])])) {
        const a=Object.hasOwn(local[kind],id) ? local[kind][id] : undefined
        const b=Object.hasOwn(incoming[kind],id) ? incoming[kind][id] : undefined
        if (!a || !b) {table[id]=a||b; continue}
        if (kind==='history') {table[id]=later(a,b)?a:b; continue}
        if (ahead(a,b)) {table[id]=a;continue}
        if (ahead(b,a)) {table[id]=b;continue}
        if (canonical(a)===canonical(b)) {table[id]=a;continue}
        const [first,other]=later(a,b) ? [a,b] : [b,a]
        const r=table[id]={...first}
        if (a._v || b._v) r._v=join(a._v,b._v)
        if (kind==='edits') {
          const saved=variants(first,other)
          if (saved.length) r.variants=saved
        } else if (!other.deleted) {
          const body=({_v,updated,...fields})=>canonical(fields)
          const text=body(other)
          if (body(first)!==text) {
            copies.push({...other,id:id+'-copy-'+fingerprint(text),conflictOf:id})
          }
        }
      }
    }
    // Never overwrite work resumed from a conflict copy or revive a deleted copy.
    for (const copy of copies) if (!Object.hasOwn(result.drafts,copy.id)) result.drafts[copy.id]=copy
    return clone(result)
  }

  let current=empty(), db, local, mode='memory', warning=''
  let validate, pending
  const actor='d'+Array.from(globalThis.crypto?.getRandomValues(new Uint32Array(3)) ||
    [Date.now(),Math.floor(Math.random()*1e9)]).map(n=>n.toString(36)).join('')
  const previous=new Map()
  function stamp(s,loaded=false) {
    for (const kind of ['drafts','edits']) {
      for (const r of Object.values(s[kind])) {
        const key=kind+'/'+r.id, before=previous.get(key)
        const { _v, ...rest }=r
        let sig=stringify(rest)
        if (!loaded && before && sig===before.sig) r._v=join(before.clock,_v)
        else if (!loaded && (before || !_v)) {
          if (kind==='edits' && before?.variants?.length && !r.variants) {
            r.variants=before.variants
            sig=stringify({...rest,variants:r.variants})
          }
          r._v=join(before?.clock,_v)
          r._v[actor]=(r._v[actor]||0)+1
        }
        previous.set(key,{sig,clock:r._v,variants:r.variants})
      }
    }
  }
  function status() {
    const storageMessage={
      memory:'当前浏览器无法保存，关闭页面前请导出备份。',
      localStorage:'已使用浏览器备用存储，请定期备份。',
      indexedDB:'已启用本机自动保存。'
    }
    return {storage:mode,
      message:[warning, storageMessage[mode]].filter(Boolean).join(' ')}
  }
  function transaction(value,readonly=false) {
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('vault',readonly?'readonly':'readwrite')
      tx.onabort=tx.onerror=()=>reject(tx.error || Error('存储不可用'))
      const store=tx.objectStore('vault')
      if (readonly) {
        const read=store.get('data')
        tx.oncomplete=()=>resolve(read.result)
      } else if (value===undefined) {
        store.put('ok','probe')
        const probe=store.get('probe'), read=store.get('data')
        store.delete('probe')
        tx.oncomplete=()=>probe.result==='ok' ? resolve(read.result) : reject(Error('读取失败'))
      } else {
        store.put(value,'data')
        tx.oncomplete=()=>resolve()
      }
    })
  }
  function openDB() {
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open(name,1)
      let expired=false
      const timer=setTimeout(()=>{expired=true;warning='打开本机存储超时，可能未显示全部进度。请重新打开页面。'; reject(Error('打开存储超时'))},12000)
      req.onupgradeneeded=()=>req.result.createObjectStore('vault')
      req.onerror=()=>{clearTimeout(timer);reject(req.error)}
      req.onsuccess=()=>{
        clearTimeout(timer)
        if (expired) {req.result.close(); return}
        db=req.result
        db.onversionchange=()=>db.close()
        resolve()
      }
    })
  }
  function recover(raw) {
    if (!raw) return empty()
    try {
      const saved=JSON.parse(raw)
      check(saved)
      if (validate?.(saved)===false) fail()
      return saved
    } catch {
      warning='部分本机数据无法读取，请从有效备份恢复。'
      return empty()
    }
  }
  async function persist() {
    if (mode==='memory') return
    const raw=stringify(current)
    if (mode==='indexedDB') {
      try {await transaction(raw);return}
      catch {mode='localStorage'}
    }
    try {local.setItem(name,stringify(current))}
    catch {mode='memory'}
  }
  async function init(checkAppData) {
    validate=checkAppData
    let saved, fallback
    try {
      local=globalThis.localStorage
      fallback=local.getItem(name)
      local.setItem(name+'-probe','ok')
      if (local.getItem(name+'-probe')==='ok') mode='localStorage'
      local.removeItem(name+'-probe')
    } catch {}
    try {
      await openDB()
      saved=await transaction()
      mode='indexedDB'
    } catch {
      if (db) try {saved=await transaction(undefined,true)} catch {}
    }
    current=recover(saved)
    if (fallback) {
      current=merge(recover(fallback),current)
      if (mode==='indexedDB' && !warning) {
        await persist()
        if (mode==='indexedDB') try {local.removeItem(name)} catch {}
      }
    }
    stamp(current,true)
    return current
  }
  function save(state) {
    current=state
    stamp(state)
    if (!pending) pending=Promise.resolve().then(()=>{
      pending=null
      return persist()
    })
    return pending
  }
  globalThis.Vault={init,save,status,merge}
})()
