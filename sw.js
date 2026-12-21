const C='so-chi-lan-v43';
const FILES=['./','./index.html','./firebase-config.js','./manifest.json','./icon-192.png'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(C).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',e=>{
  e.waitUntil(
    caches.keys()
      .then(keys=>Promise.all(keys.filter(key=>key!==C).map(key=>caches.delete(key))))
      .then(()=>self.clients.claim())
  );
});

self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET')return;

  const url=new URL(r.url);
  if(url.origin!==location.origin)return;

  if(r.mode==='navigate'){
    e.respondWith(
      fetch(r).then(res=>{
        if(res.ok){
          const update=caches.open(C).then(cache=>cache.put(r,res.clone()));
          e.waitUntil(update);
        }
        return res;
      }).catch(async()=>{
        return (await caches.match('./index.html')) ||
          (await caches.match('./')) ||
          Response.error();
      })
    );
    return;
  }

  e.respondWith(
    fetch(r).then(res=>{
      if(res.ok && (res.type==='basic'||res.type==='default')){
        const update=caches.open(C).then(cache=>cache.put(r,res.clone()));
        e.waitUntil(update);
      }
      return res;
    }).catch(()=>caches.match(r).then(cached=>cached||Response.error()))
  );
});
