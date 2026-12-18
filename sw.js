'use strict';
const PREFIX='market-pulse-v';
const CACHE_NAME=PREFIX+'8-source-freshness';
const scoped=path=>new URL(path,self.registration.scope).href;
const CORE=['index.html','manifest.webmanifest','icon-192.png','icon-512.png','gold-calculator.js','market-freshness.js'];
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(CORE.map(path=>new Request(scoped(path),{cache:'reload'})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return;
 if(req.mode==='navigate'){
  event.respondWith(fetch(req).catch(async()=>await (await caches.open(CACHE_NAME)).match(scoped('index.html'))||new Response('Offline',{status:503})));return;
 }
 if(CORE.some(path=>scoped(path)===req.url)){
  event.respondWith(caches.open(CACHE_NAME).then(cache=>cache.match(req)).then(hit=>hit||fetch(req)));
 }
});
