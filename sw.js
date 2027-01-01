"use strict";
// Fixed notification text; no remote commands, links or sensitive event details.
const CONTENT={
 guest:["Guest access requested","Review the request on your laptop using Windows Hello."],
 calculator:["Guest permission requested","Review the request on your laptop."],
 owner:["JARVIS security lockdown","An owner-only action was blocked. Review on your laptop."],
 reminder:["JARVIS reminder","A reminder is due. Open JARVIS for the details."],
 test:["JARVIS phone alerts","Your test notification arrived."]
};
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("push",event=>{
 let kind="generic";
 try{const data=event.data?.json();if(data && Object.hasOwn(CONTENT,data.kind))kind=data.kind;}catch(_){}
 const message=CONTENT[kind]||["JARVIS alert","An alert is waiting on your laptop."];
 event.waitUntil(self.registration.showNotification(message[0],{body:message[1],icon:"./icon-192.png",badge:"./icon-192.png",tag:"jarvis-"+kind}));
});
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 event.waitUntil((async()=>{
   const target=new URL("./",self.registration.scope).href;
   const clients=await self.clients.matchAll({type:"window",includeUncontrolled:true});
   for(const client of clients){if(client.url===target && "focus" in client)return client.focus();}
   return self.clients.openWindow(target);
 })());
});
