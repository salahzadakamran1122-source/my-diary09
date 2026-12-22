const root=self.registration.scope;
const cacheKey='md-app-'+root+'-v13';
const assets=['index.html','manifest.json','icons/icon-192.png','icons/icon-512.png'].map(f=>new URL(f,root).href);
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheKey).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('md-app-'+root+'-')&&k!==cacheKey).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
async function receive(request){
 let status='shareError';
 try{
  const file=(await request.formData()).get('backup');
  if(!(file instanceof Blob)||!file.size)throw Error();
  await new Promise((resolve,reject)=>{
   const req=indexedDB.open('md_library_db',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('files',{keyPath:'id'});
   req.onerror=()=>reject(req.error);
   req.onsuccess=()=>{
    const db=req.result,tx=db.transaction('files','readwrite');
    tx.objectStore('files').put({id:'__incoming_backup__',blob:file});
    tx.oncomplete=()=>{db.close();resolve()};
    tx.onabort=()=>{db.close();reject(tx.error)}
   }
  });
  status='restoreIncoming'
 }catch{}
 return Response.redirect(root+'index.html?'+status+'=1',303)
}
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method==='POST'&&r.url===root+'incoming'){e.respondWith(receive(r));return}
 if(r.method!=='GET')return;
 const url=r.url.split('?')[0],key=url===root?assets[0]:url;
 if(!assets.includes(key))return;
 e.respondWith((async()=>{
  const c=await caches.open(cacheKey);
  try{
   const response=await fetch(r);
   if(response.ok){try{await c.put(key,response.clone())}catch{}return response}
   return await c.match(key)||response
  }catch{return await c.match(key)||Response.error()}
 })())
});
