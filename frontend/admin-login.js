'use strict';
(async()=>{
 const status=document.getElementById('adminMessage'),google=document.getElementById('googleLogin'),legacy=document.getElementById('legacyLogin');
 const params=new URLSearchParams(location.search);try{const id=params.get('order');if(id&&/^(TEST|LC)-[A-F0-9]{8}$/.test(id))sessionStorage.setItem('jjall-notice-order',id)}catch{}const reason=params.get('google'),detail=params.get('reason')||'';
 try{
  const r=await fetch('/api/me',{credentials:'same-origin'});if(!r.ok)throw Error();
  const info=await r.json();
  if(info.googleReady){google.hidden=false;status.textContent=reason==='denied'?'บัญชี Google นี้ไม่ได้รับสิทธิ์ กรุณาติดต่อเจ้าของร้าน':reason==='retry'?'เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่'+(/^[a-z0-9_]{1,50}$/.test(detail)?' (รหัสตรวจสอบ: '+detail+')':''):'เลือกบัญชี Gmail ที่ได้รับอนุญาตจากเจ้าของร้าน';}
  else status.textContent='Google Login ยังรอตั้งค่า เจ้าของร้านสามารถใช้งานผ่านช่องทางเดิมได้';
  if(info.legacyLogin)legacy.hidden=false;
 }catch{status.textContent='ระบบยังไม่พร้อม กรุณาลองใหม่ภายหลัง';}
})();
