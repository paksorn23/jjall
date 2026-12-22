'use strict';
const jjallRegistration=('serviceWorker' in navigator)?navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready).catch(()=>null):Promise.resolve(null);
