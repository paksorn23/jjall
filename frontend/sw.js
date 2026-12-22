// Deliberately no application or customer-data caching.
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{
 let p={};try{p=e.data.json()}catch{}
 const id=typeof p.id==='string'&&/^(TEST|LC)-[A-F0-9]{8}$/.test(p.id)?p.id:null;
 e.waitUntil(self.registration.showNotification(p.title||'JJAll',{body:p.body||'มีรายการใหม่ กรุณาตรวจสอบ',icon:'/icon-192.png',badge:'/icon-192.png',tag:id||'jjall-test',data:{id},renotify:true,...(id?{actions:[{action:'call',title:'โทรหาลูกค้า'}]}:{})}));
});
self.addEventListener('notificationclick',e=>{
 e.notification.close();
 const id=e.notification.data?.id;
 const target=new URL('/admin',self.location.origin);
 if(id&&/^(TEST|LC)-[A-F0-9]{8}$/.test(id)){target.searchParams.set('order',id);target.searchParams.set('contact','1')}
 e.waitUntil((async()=>{for(const client of await self.clients.matchAll({type:'window',includeUncontrolled:true})){if(new URL(client.url).pathname==='/admin'){await client.navigate(target.href);return client.focus()}}return self.clients.openWindow(target.href)})());
});
