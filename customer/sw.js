/* Speed Force · خدمة العملاء — service worker */
const CACHE = 'sfd-customer-v1';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];

self.addEventListener('install', function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.addAll(SHELL).catch(function(){}); }));
});

self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }));
});

self.addEventListener('fetch', function(e){
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  // never cache the backend
  if(url.hostname.endsWith('supabase.co')) return;
  // app shell: network first so updates land, cache as fallback
  if(req.mode === 'navigate'){
    e.respondWith(fetch(req).then(function(r){
      const cp = r.clone();
      caches.open(CACHE).then(function(c){ c.put('./index.html', cp); });
      return r;
    }).catch(function(){ return caches.match('./index.html'); }));
    return;
  }
  // static assets: cache first
  if(/\.(png|jpg|jpeg|webp|svg|woff2?|ttf|css|js)$/.test(url.pathname)){
    e.respondWith(caches.match(req).then(function(hit){
      return hit || fetch(req).then(function(r){
        const cp = r.clone();
        caches.open(CACHE).then(function(c){ c.put(req, cp); });
        return r;
      }).catch(function(){ return hit; });
    }));
  }
});

self.addEventListener('push', function(e){
  let d = {};
  try{ d = e.data ? e.data.json() : {}; }catch(err){ d = { title: 'Speed Force', body: e.data ? e.data.text() : '' }; }
  const title = d.title || 'Speed Force';
  const opts = {
    body: d.body || '',
    icon: './icon-192.png',
    badge: './icon-180.png',
    dir: 'rtl',
    lang: 'ar',
    tag: d.tag || 'sfd',
    data: { url: d.url || './' }
  };
  e.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', function(e){
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({type:'window', includeUncontrolled:true}).then(function(list){
    for(const c of list){ if('focus' in c){ try{ c.navigate(target); }catch(err){} return c.focus(); } }
    if(self.clients.openWindow) return self.clients.openWindow(target);
  }));
});
