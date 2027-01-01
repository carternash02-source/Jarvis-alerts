"use strict";
const $=id=>document.getElementById(id);
const cfg=window.JARVIS_CONFIG;
let registration;
const installed=()=>matchMedia("(display-mode: standalone)").matches || navigator.standalone===true;
const enc=new TextEncoder();
function b64u(bytes){return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");}
function from64(s){return Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-s.length%4)%4)),c=>c.charCodeAt(0));}
function status(title,detail){$("status").textContent=title;$("detail").textContent=detail;}
function clearCode(){$("code").value="";$("pair").hidden=true;}
async function encryptPair(subscription){
  const local=await crypto.subtle.generateKey({name:"ECDH",namedCurve:"P-256"},true,["deriveBits"]);
  const peer=await crypto.subtle.importKey("raw",from64(cfg.pairPublic),{name:"ECDH",namedCurve:"P-256"},false,[]);
  const bits=await crypto.subtle.deriveBits({name:"ECDH",public:peer},local.privateKey,256);
  const base=await crypto.subtle.importKey("raw",bits,"HKDF",false,["deriveKey"]);
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await crypto.subtle.deriveKey({name:"HKDF",hash:"SHA-256",salt,info:enc.encode("JARVIS-PHONE-PAIR-v1")},base,{name:"AES-GCM",length:256},false,["encrypt"]);
  const data=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode("JARVIS1")},key,enc.encode(JSON.stringify({vapid:cfg.vapidPublic,subscription:subscription.toJSON()})));
  const epk=await crypto.subtle.exportKey("raw",local.publicKey);
  return "JARVIS1."+b64u(enc.encode(JSON.stringify({epk:b64u(epk),salt:b64u(salt),iv:b64u(iv),data:b64u(data)})));
}
async function prepare(){
  clearCode();
  if(!cfg || cfg.version!==1){status("Setup missing","Ask JARVIS on the laptop to generate the public site files.");return;}
  if(!window.isSecureContext || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)){
    status("Home Screen app required","Open the HTTPS page in Safari, add it to your Home Screen, then open that icon.");return;
  }
  if(!installed()){
    status("Install JARVIS","In Safari, tap Share → Add to Home Screen, then launch the new JARVIS icon.");return;
  }
  try{
    registration=await navigator.serviceWorker.register("./sw.js");
    registration=await navigator.serviceWorker.ready;
    const existing=await registration.pushManager.getSubscription();
    if(existing && Notification.permission==="granted"){
      status("Notifications enabled","If you have not paired the laptop yet, export the encrypted setup code.");
      $("enable").textContent="Export pairing code";$("disconnect").hidden=false;
    }else status("Ready to pair","Tap Enable notifications and allow the iPhone prompt.");
    $("enable").disabled=false;
  }catch(_){status("Could not start","Check the HTTPS site and try reopening the Home Screen app.");}
}
$("enable").addEventListener("click",async()=>{
  $("enable").disabled=true;
  try{
    const result=await Notification.requestPermission();
    if(result!=="granted"){status("Notifications not allowed","You can change this in iPhone notification settings.");return;}
    let subscription=await registration.pushManager.getSubscription();
    if(subscription && subscription.options.applicationServerKey){
      if(b64u(subscription.options.applicationServerKey)!==cfg.vapidPublic){
        await subscription.unsubscribe();subscription=null;
      }
    }
    if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:from64(cfg.vapidPublic)});
    $("code").value=await encryptPair(subscription);$("pair").hidden=false;$("disconnect").hidden=false;
    $("share").hidden=typeof navigator.share!=="function";
    $("enable").textContent="Export pairing code";
    status("Ready for laptop pairing","Copy or share the encrypted pairing code to your laptop.");
  }catch(_){status("Pairing unavailable","Check connection and notification permission, then try again.");}
  finally{$("enable").disabled=false;}
});
$("copy").addEventListener("click",async()=>{
  try{await navigator.clipboard.writeText($("code").value);$("copy").textContent="Copied";setTimeout(()=>$("copy").textContent="Copy code",2000);}
  catch(_){$("code").focus();$("code").select();status("Copy manually","Select and copy the encrypted code.");}
});
$("share").addEventListener("click",async()=>{try{await navigator.share({title:"JARVIS encrypted phone pairing",text:$("code").value});}catch(_){}});
$("disconnect").addEventListener("click",async()=>{
  if(!confirm("Stop JARVIS push notifications on this phone?"))return;
  try{const sub=await registration.pushManager.getSubscription();if(sub)await sub.unsubscribe();clearCode();$("disconnect").hidden=true;$("enable").textContent="Enable notifications";status("Disconnected","Also select Disconnect in laptop setup.");}
  catch(_){status("Could not disconnect","Remove the JARVIS Home Screen app or disable its notifications in Settings.");}
});
prepare();
