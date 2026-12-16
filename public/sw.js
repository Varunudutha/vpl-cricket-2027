const prefix='vpl-shell-',cache=prefix+'V1'
self.addEventListener('install',e=>e.waitUntil(caches.open(cache).then(c=>c.addAll(['/', '/ground.webp','/teams/bull.webp','/teams/cobra.webp','/teams/eagle.webp','/teams/elephant.webp','/teams/lion.webp','/teams/phoenix.webp','/teams/tiger.webp','/teams/wolf.webp','/mark.svg','/icon-192.png','/icon-512.png']))))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(x=>x.startsWith(prefix)&&x!==cache).map(x=>caches.delete(x)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||url.origin!==location.origin||/^\/(api|socket\.io|overlay)\//.test(url.pathname))return
 e.respondWith((async()=>{
 const c=await caches.open(cache),nav=e.request.mode==='navigate',key=nav?'/':e.request
 if(url.pathname.startsWith('/assets/')){const hit=await c.match(key);if(hit)return hit}
 try{const r=await fetch(e.request);if(r.ok&&(nav||['image','font','style','script'].includes(e.request.destination)))await c.put(key,r.clone());return r}
 catch{return await c.match(key)||Response.error()}
 })())
})
