'use strict';
const $=id=>document.getElementById(id), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), money=n=>'฿'+Number(n).toLocaleString('th-TH'), fmt=n=>Number(n).toLocaleString('th-TH');
const roleNames={guest:'ผู้เยี่ยมชม',customer:'ลูกค้า',family:'ครอบครัว',owner:'เจ้าของร้าน'}, states={pending:'ยังไม่ตรวจสอบ',approved:'ตรวจสอบแล้ว',rejected:'ระงับการสั่งซื้อ',confirmed:'ยืนยันแล้ว',assigned:'ยืนยันแล้ว',delivered:'ส่งแล้ว',cancelled:'ยกเลิก'};
let pilotMode=false,liveMode=false, policyVersion='',termsVersion='',readiness={},orderKey='';
let webDiscountPct=0,products=[], me={role:'guest'}, lineReady=false, otpReady=false, otpSent=false, otpPhone='', view='shop',cat='ทั้งหมด',search='',cart=[],records=[],msg='',busy=false;
try{const old=JSON.parse(localStorage.getItem('lamai-catalog-cart'));cart=Array.isArray(old)?old:old&&typeof old==='object'?Object.entries(old).map(([id,qty])=>({id,qty,note:''})):[]}catch{cart=[]}
function cleanCart(){const seen={};cart=cart.filter(x=>{if(!x||!products.some(p=>p.id===x.id)||!Number.isInteger(x.qty)||x.qty<1||x.qty+(seen[x.id]||0)>1000)return false;seen[x.id]=(seen[x.id]||0)+x.qty;x.note=typeof x.note==='string'?x.note.slice(0,180):'';return true}).slice(0,20)}
const cartSave=()=>localStorage.setItem('lamai-catalog-cart',JSON.stringify(cart));
const api=async(path,b)=>{const r=await fetch('/api/'+path,{credentials:'same-origin',...(b?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}:{})});let j;try{j=await r.json()}catch{throw new Error('ระบบยังไม่พร้อม กรุณาลองใหม่')};if(!r.ok)throw new Error(j.error||'เกิดข้อผิดพลาด');return j};
const toast=t=>{const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',5000)};
const navCustomer=[['shop','▦','หน้าร้าน'],['cart','▤','ตะกร้าสินค้า'],['myorders','▣','คำสั่งซื้อของฉัน']];
const navStaff=[['shop','▦','หน้าร้าน'],['orders','▣','จัดการคำสั่งซื้อ'],['members','◎','CRM / ข้อมูลลูกค้า']];
const nav=()=>me.role==='owner'?[['shop','▦','หน้าร้าน'],['orders','▣','จัดการคำสั่งซื้อ'],['staff','◉','จัดการบัญชีครอบครัว']]:me.role==='family'?[['shop','▦','หน้าร้าน'],['orders','▣','จัดการคำสั่งซื้อ']]:navCustomer;
const isStaff=()=>['owner','family'].includes(me.role);
const weighedRope=x=>x.measure==='m'||x.measure==='roll';
const ropeUnit=x=>x.measure==='roll'?'ม้วน':'เมตร';
const oldRope=x=>!weighedRope(x)&&products.some(p=>p.id===x.id&&p.ropeRates);
const cartRate=(p,line)=>p.ropeRates?.[line.measure]??p.price;
const ropeItems=o=>o.items.filter(weighedRope);
const previousWeights=o=>ropeItems(o).map(p=>p.grams??null);
const waiting=o=>ropeItems(o).some(p=>!p.grams);
const showAmount=(amount,pending)=>pending?(amount?'เบื้องต้น '+money(amount)+' · ยังไม่รวมเชือกรอชั่ง':'รอชั่งเชือก'):money(amount);
function discounted(gross,pct){
 const cents=Math.round(gross*100),off=Math.round(cents*pct/100);
 return {off:off/100,net:(cents-off)/100};
}
function priceSummary(gross,pct,pending=false,savedNet){
 const {off,net}=discounted(gross,pct);
 if(!pct)return showAmount(savedNet??gross,pending);
 if(pending&&!gross)return 'รอชั่งเชือก · ลด '+pct+'% หลังชั่ง';
 return '<div class="tiny muted">ก่อนลด '+money(gross)+'</div><div style="color:#156440">ส่วนลด '+pct+'% −'+money(off)+'</div><strong>'+
  (pending?'ยอดเบื้องต้น ':'ยอดสุทธิ ')+money(savedNet??net)+'</strong>'+(pending?'<div class="tiny">ยังไม่รวมเชือก · คิดส่วนลดใหม่หลังชั่ง</div>':'');
}
function orderSummary(o){
 const gross=o.items.reduce((sum,p)=>sum+(p.amount??(weighedRope(p)?0:p.price*p.qty)),0);
 return priceSummary(gross,o.items[0]?.discountPct??0,waiting(o),o.total);
}
const count=()=>cart.reduce((a,x)=>a+x.qty,0), total=()=>cart.filter(x=>!weighedRope(x)).reduce((a,x)=>a+(products.find(p=>p.id===x.id)?.price||0)*x.qty,0), weight=()=>cart.reduce((a,x)=>a+(products.find(p=>p.id===x.id)?.kg||0)*x.qty,0);
const productUnit=p=>p?.unit||'กระสอบ';
const cartUnit=()=>{const units=new Set(cart.map(x=>weighedRope(x)?ropeUnit(x):productUnit(products.find(p=>p.id===x.id))));return units.size===1?[...units][0]:'หน่วย'};
const cartSummary=()=>cart.some(weighedRope)&&cartUnit()==='หน่วย'?cart.length+' รายการ':fmt(count())+' '+esc(cartUnit());
const knownCartWeight=()=>!cart.some(weighedRope)&&cart.every(x=>Number.isFinite(products.find(p=>p.id===x.id)?.kg));
const productKey=p=>p.group||p.id;
const productTitle=p=>p.title||p.name;
const productVariants=p=>products.filter(x=>productKey(x)===productKey(p));
const productImage=(p,cover=false,attrs='')=>{const img=(cover?p.cover:null)||p.img;return img?'<img src="/product'+esc(img)+'.jpg" alt="'+esc(productTitle(p))+'" '+attrs+'>':'<div class="product-fallback">ไม่มีรูปภาพ</div>'};
const priceText=n=>Number.isInteger(n)?money(n):'฿'+n.toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
const salePrice=price=>discounted(price,webDiscountPct).net;
function priceDisplay(prices,unit=''){
 const low=Math.min(...prices),high=Math.max(...prices);
 const range=(a,b)=>priceText(a)+(a===b?'':'<wbr>–'+priceText(b));
 const before=webDiscountPct?'<span class="price-before"><del aria-label="ราคาปกติ">'+range(low,high)+'</del> <span class="sale-tag">ลด '+webDiscountPct+'%</span></span>':'';
 return '<span class="price-stack">'+before+'<span><span class="money">'+range(salePrice(low),salePrice(high))+'</span>'+
   (unit?' <span class="tiny muted">/ '+esc(unit)+'</span>':'')+'</span></span>';
}
const optionPrice=price=>webDiscountPct?priceText(price)+' → '+priceText(salePrice(price)):money(price);
const canOrder=()=>me.role==='guest'||(me.role==='customer'&&me.member.status!=='rejected');
const newDraft=()=>({ship_farm:'',ship_phone:''});
let checkoutDraft=newDraft();
const badge=(s,order=false)=>'<span class="pill '+(s==='pending'?'orange':s==='rejected'||s==='cancelled'?'gray':'success')+'">'+esc(order&&s==='pending'?'รอร้านโทรยืนยัน':states[s]||s)+'</span>';
const btn=(label,action,value='',cls='')=>'<button class="'+cls+'" data-action="'+action+'" data-value="'+esc(value)+'">'+label+'</button>';
const head=(h,d)=>'<div class="heading"><div><h1>'+h+'</h1><p class="muted">'+d+'</p></div></div>';
const section=(body)=>'<div class="panel">'+body+'</div>';
const table=(headers,body)=>'<div class="tablewrap"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';
const empty=(text)=>'<div class="empty">'+text+'</div>';
const canView=v=>nav().some(n=>n[0]===v);
const loginButton=()=>btn('เข้าสู่ระบบ','nav','profile','small');
function loginPage(){
 const preview=me.role!=='guest';const enabled=otpReady&&!preview;
 const line=(!preview&&lineReady)?'<a href="/auth/line/start" class="btn line-login">เข้าสู่ระบบด้วย LINE</a>':'<button class="line-login" disabled>เข้าสู่ระบบด้วย LINE</button>';
 return head('เข้าสู่ระบบ / สมัครสมาชิก','ใช้บัญชี LINE ของคุณ ไม่ต้องสร้างรหัสผ่าน')+section('<div class="loginbox spaced"><h2>ยินดีต้อนรับสู่ JJAll</h2><p>เลือกสินค้าได้เลย เมื่อพร้อมทดลอง ให้เข้าสู่ระบบด้วย LINE โปรดอ่าน <a href="/privacy.html" target="_blank" rel="noopener">นโยบายความเป็นส่วนตัว</a> ก่อนเข้าสู่ระบบ</p>'+line+
 (preview?'<p class="notebox">ตัวอย่างหน้าล็อกอินสำหรับเจ้าของร้าน · ทดสอบจริงผ่านบัญชีผู้ทดสอบที่ได้รับอนุญาตและไม่ใช่บัญชีเจ้าของ</p>':!lineReady?'<p class="notebox">ระบบกำลังเชื่อม LINE Login ยังไม่สามารถเข้าสู่ระบบจริงได้</p>':'')+
 (otpReady?'<hr><h3>เข้าสู่ระบบด้วยเบอร์โทรศัพท์ (ทางเลือก)</h3><form id="otpStartForm" class="spaced"><div><label for="otpPhone">เบอร์มือถือไทย</label><input id="otpPhone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="08XXXXXXXX" maxlength="17" required value="'+esc(otpPhone)+'" '+(otpSent?'readonly':'')+'></div><button type="submit" '+(!enabled?'disabled':'')+'>'+(otpSent?'ส่งรหัสอีกครั้ง':'รับรหัส OTP')+'</button>'+ (otpSent?btn('เปลี่ยนเบอร์','otp-reset','','secondary small'):'')+'</form>'+
 (otpSent?'<form id="otpCheckForm" class="spaced"><label for="otpCode">รหัส OTP 6 หลัก</label><input id="otpCode" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" placeholder="กรอกรหัส 6 หลัก" required><button type="submit" '+(!enabled?'disabled':'')+'>ยืนยันรหัสและเข้าสู่ระบบ</button></form>':''):'')+
 '<p class="smalltext muted">เข้าสู่ระบบ → เลือกสินค้า → กรอกชื่อและเบอร์โทร ร้านจะโทรยืนยันรายการและจุดจัดส่ง · ข้อมูลลูกค้าเดิมจะเชื่อมโดยพนักงานหลังตรวจสอบ</p></div>');
}
function cartBar(){
 if(!canOrder()||view==='cart'||count()===0)return '';
 return '<div class="cart-dock"><button type="button" class="cart-dock-button" data-action="nav" data-value="cart"><span class="cart-dock-summary"><span>ตะกร้า · '+cartSummary()+'</span><strong>'+(cart.some(oldRope)?'กรุณาแก้ไขตะกร้า':cart.some(weighedRope)?'รอชั่งเชือก':money(discounted(total(),webDiscountPct).net))+'</strong></span><span class="cart-dock-cta">ไปสั่งซื้อ</span></button></div>';
}
function render(){
  if(!canView(view))view='shop';
  const previousCategoryScroll=$('categoryChips')?.scrollLeft||0;
  const dock=cartBar();document.body.classList.toggle('has-cart-dock',Boolean(dock));document.body.classList.toggle('shop-view',view==='shop');
  $('app').innerHTML='<div class="layout"><div class="masthead-group"><header class="brand brand-photo site-masthead"><div class="brand-title"><svg class="jjall-logo" viewBox="16 27 593 142" role="img" aria-label="JJALL" fill="currentColor"><path d="M32 27H111V119C111 152 93 169 60 169Q32 169 16 148L34 127Q45 142 59 142Q79 142 79 120V53H32Z"/><path transform="translate(107 0)" d="M32 27H111V119C111 152 93 169 60 169Q32 169 16 148L34 127Q45 142 59 142Q79 142 79 120V53H32Z"/><path fill-rule="evenodd" d="M227 166L287 27H318L379 166H345L333 136H271L259 166ZM281 112H323L302 60Z"/><path d="M392 27H424V140H491V166H392Z"/><path transform="translate(117 0)" d="M392 27H424V140H491V166H392Z"/></svg><span>ALL AQUA SUPPLIES</span></div></header><aside class="side"><div class="navsection"><div class="navlabel">JJAll</div>'+nav().map(([v,icon,name])=>btn('<span class="ico">'+icon+'</span>'+name+(v==='cart'&&count()?' ('+count()+')':''),'nav',v,'nav '+(view===v?'active':''))).join('')+'</div><div class="sidefoot">ระโนด · สงขลา<br>All Aqua Supplies<br><br>ระบบเตรียมใช้งานจริง</div></aside></div><main class="main"><header class="topbar"><div class="context">ระโนด, สงขลา / '+esc(view==='profile'?'เข้าสู่ระบบ':nav().find(x=>x[0]===view)?.[2]||'')+'</div><div class="actions"><span class="pill '+(liveMode?'':'orange')+'">'+(liveMode?'ระบบใช้งานจริง':'โหมดทดลอง · ไม่จัดส่งจริง')+'</span><span class="pill">'+esc(roleNames[me.role])+'</span>'+(me.role==='guest'?'':me.role==='customer'?(me.member.loginMethod==='guest'?(view==='myorders'?btn('ปิดประวัติบนเครื่องนี้','logout','','secondary small'):''):btn('ออกจากระบบ','logout','','secondary small')):(me.loginMethod==='google'?btn('ออกจากระบบ','admin-logout','','secondary small'):'<a class="btn secondary small" href="/signout-with-chatgpt?return_to=%2F" target="_top">ออกจากระบบเจ้าของร้าน</a>'))+(me.role==='guest'||me.role==='customer'?btn('ตะกร้า '+count(),'nav','cart','secondary small'):'')+'</div></header><div class="content">'+(msg?'<div class="banner">'+esc(msg)+'</div>':'')+({shop,cart:cartPage,profile,myorders:ordersPage,orders:ordersPage,members,staff,readiness:readinessPage,loginPreview:loginPage}[view]||shop)()+'<div class="foot">JJ ALL · 119/3 หมู่ 1 ต.ระวะ อ.ระโนด จ.สงขลา 90140 · โทร <a href="tel:0872953214">087-295-3214</a> · ราคาสินค้าตามรายการที่ร้านกำหนด <a href="/terms.html" target="_blank" rel="noopener">เงื่อนไขการสั่งซื้อ</a> · <a href="/privacy.html" target="_blank" rel="noopener">นโยบายความเป็นส่วนตัว</a></div></div>'+dock+'</main></div>';
  const chips=$('categoryChips');if(chips){chips.scrollLeft=previousCategoryScroll;ensureCategoryVisible();}
}
function searchRank(p,query){
 const id=p.id.toLowerCase(),name=p.name.toLowerCase(),variant=(p.variant||'').toLowerCase();
 if(id===query||name===query)return 0;
 if(p.cat==='สายพาน'){
  const term=query.replace(/[- ]/g,'');
  if(/^(?:fm|hm|a|b)\d+(?:\.\d+)?$/.test(term))return variant.replace('-','')===term?0:Infinity;
  if(term&&[id,name,variant].some(t=>t.replace(/[- ]/g,'').includes(term)))return 1;
 }
 if(name.startsWith(query)||id.startsWith(query)||variant===query)return 1;
 if([name,id,variant,productTitle(p).toLowerCase()].some(t=>t.includes(query)))return 2;
 return [p.desc,p.detail].some(t=>t?.toLowerCase().includes(query))?3:Infinity;
}
function productCards(){
 const query=search.trim().toLowerCase(),groups=new Map();
 let direct=false;
 for(const p of products){
  if(!query&&cat!=='ทั้งหมด'&&p.cat!==cat)continue;
  const rank=query?searchRank(p,query):0;
  if(rank===Infinity)continue;
  if(rank<3)direct=true;
  const key=productKey(p);
  if(!groups.has(key))groups.set(key,{rank,items:[]});
  const group=groups.get(key);
  group.rank=Math.min(rank,group.rank);
  group.items.push({p,rank});
 }
 return [...groups.values()].filter(g=>!direct||g.rank<3).sort((a,b)=>a.rank-b.rank).map(g=>{
  const ps=g.items.filter(x=>!direct||x.rank<3).sort((a,b)=>a.rank-b.rank).map(x=>x.p);
  const p=ps[0],multi=ps.length>1;
  const label=p.cat==='สายพาน'&&!multi?p.name:productTitle(p);
  return '<article class="product"><div class="photo '+(p.group?'imported-photo':'')+'">'+productImage(p,true,'loading="lazy" decoding="async"')+'</div><div class="body"><div class="tiny muted">'+esc(p.cat)+'</div><h3>'+esc(label)+'</h3><p class="smalltext muted">'+(p.cat==='สายพาน'&&query?esc(multi?'เลือกเบอร์ที่ต้องการ · ภาพประกอบ':p.id+' · ภาพประกอบ'):esc(p.desc))+'</p>'+(multi?'<p class="smalltext muted">'+ps.length+' ตัวเลือก</p>':'')+'<div class="footer"><div>'+priceDisplay(p.ropeRates?Object.values(p.ropeRates):ps.map(x=>x.price),productUnit(p))+'</div>'+btn(multi?'เลือกตัวเลือก':'+ ตะกร้า','add',p.id,'small')+'</div></div></article>'
 }).join('')||empty('ไม่พบสินค้า')
}
const activeCategory=()=>search.trim()?'ทั้งหมด':cat;
function shop(){return (webDiscountPct?'<div class="notebox"><strong>สั่งผ่านเว็บ ลด '+webDiscountPct+'% ทุกออเดอร์</strong> · คิดส่วนลดจากยอดรวมในตะกร้า</div>':'')+'<div id="catalog" class="filters catalog-filters"><input id="search" aria-label="ค้นหาสินค้า" placeholder="ค้นหาทุกหมวดด้วยชื่อสินค้า หรือรหัส..." value="'+esc(search)+'"></div><nav class="catalog-categories" id="categoryBar" aria-label="หมวดหมู่สินค้า"><div id="categoryChips" class="chips">'+['ทั้งหมด',...new Set(products.map(x=>x.cat))].map(c=>'<button type="button" class="chip '+(activeCategory()===c?'active':'')+'" data-action="category" data-value="'+esc(c)+'" aria-pressed="'+(activeCategory()===c)+'">'+esc(c)+'</button>').join('')+'</div></nav><div id="products" class="grid product-grid">'+productCards()+'</div>'}
function ensureCategoryVisible(){
 const chips=$('categoryChips'),active=chips?.querySelector('.active');if(!active)return;
 const outer=chips.getBoundingClientRect(),inner=active.getBoundingClientRect();
 if(inner.left<outer.left)chips.scrollLeft+=inner.left-outer.left-4;
 else if(inner.right>outer.right)chips.scrollLeft+=inner.right-outer.right+4;
}
function refreshCatalog(){
 const grid=$('products'),chips=$('categoryChips');
 if(!grid||!chips)return;
 const selected=activeCategory();
 for(const chip of chips.querySelectorAll('[data-action="category"]')){
  const active=chip.dataset.value===selected;
  chip.classList.toggle('active',active);
  chip.setAttribute('aria-pressed',String(active));
 }
 grid.innerHTML=productCards();ensureCategoryVisible();
}
function selectCategory(value){
 if(view!=='shop'||!['ทั้งหมด',...new Set(products.map(p=>p.cat))].includes(value))return;
 cat=value;search='';$('search').value='';
 refreshCatalog();
 const grid=$('products'),bar=$('categoryBar');
 if(!grid||!bar)return;
 // Account for the sticky category bar so the first row isn't hidden beneath it.
 const top=Math.max(0,window.scrollY+grid.getBoundingClientRect().top-bar.offsetHeight-8);
 window.scrollTo({top,behavior:'auto'});
}

function checkoutFields(){
 const d=checkoutDraft;
 return '<div class="spaced checkout-fields"><h2>ข้อมูลติดต่อ</h2><label for="ship_farm">ชื่อฟาร์ม / ชื่อบ่อ / ชื่อผู้รับ</label><input id="ship_farm" required maxlength="120" value="'+esc(d.ship_farm)+'" placeholder="เช่น บ่อระโนด / บ่อ 2"><label for="ship_phone">เบอร์โทรผู้ติดต่อสำหรับออเดอร์นี้</label><input id="ship_phone" type="tel" inputmode="tel" maxlength="20" required value="'+esc(d.ship_phone)+'" placeholder="08XXXXXXXX">'+
 '<p class="smalltext muted">ร้านจะโทรสอบถามสถานที่จัดส่งและวิธีชำระเงิน</p>'+btn(pilotMode?'ส่งคำขอทดลอง':'ส่งคำขอสั่งซื้อ','checkout')+'<p class="smalltext muted"><a class="subtlelink" href="/privacy.html" target="_blank" rel="noopener">นโยบายความเป็นส่วนตัว</a> · <a class="subtlelink" href="/terms.html" target="_blank" rel="noopener">เงื่อนไขการสั่งซื้อ</a></p></div>';
}
let editingLine=-1, dialogProduct=null;
function openCartDialog(id,index=-1){
 if(!canOrder())return toast('กรุณาใช้มุมมองลูกค้าเพื่อสั่งซื้อ');
 const p=products.find(x=>x.id===id);if(!p)return;
 if(index<0&&cart.length>=20)return toast('เพิ่มได้สูงสุด 20 รายการต่อออเดอร์');
 editingLine=index;dialogProduct=p;const line=cart[index],variants=productVariants(p);
 const max=1000-cart.reduce((a,x,i)=>a+(x.id===id&&i!==index?x.qty:0),0);
 if(max<1&&variants.length===1)return toast('กรุณาติดต่อร้านสำหรับจำนวนมากกว่านี้');
 const d=$('cartDialog');
 d.innerHTML='<form id="cartItemForm" class="spaced"><div class="row"><h2 id="cartDialogTitle">'+(line?'แก้ไขรายการ':'เพิ่มลงตะกร้า')+'</h2><button type="button" data-action="cart-close" class="secondary small" aria-label="ปิด">✕</button></div><div class="cart-dialog-product" id="cartProductInfo"></div>'+(variants.length>1?'<label for="cartVariant">เลือกตัวเลือกสินค้า</label><select id="cartVariant">'+variants.map(v=>'<option value="'+esc(v.id)+'" '+(v.id===p.id?'selected':'')+'>'+esc(v.variant||v.name)+(v.cat==='สายพาน'?' · '+esc(v.id):'')+(v.ropeRates?'':' — '+optionPrice(v.price))+'</option>').join('')+'</select>':'')+(p.ropeRates?'<label for="ropeMeasure">วิธีสั่งเชือก</label><select id="ropeMeasure"><option value="m">ตัดแบ่งเป็นเมตร · '+optionPrice(p.ropeRates.m)+'/กก.</option><option value="roll" '+(line?.measure==='roll'?'selected':'')+'>ยกม้วน · '+optionPrice(p.ropeRates.roll)+'/กก.</option></select><small>ร้านจะชั่งน้ำหนักจริงและโทรแจ้งยอดก่อนยืนยัน</small>':'')+'<label for="cartQty" id="cartQtyLabel">จำนวน</label><div class="cart-quantity"><button type="button" class="secondary" data-action="cart-step" data-value="-1">−</button><input id="cartQty" name="qty" type="number" min="1" max="'+max+'" step="1" inputmode="numeric" required value="'+(line?.qty||1)+'"><button type="button" class="secondary" data-action="cart-step" data-value="1">+</button></div><label for="cartNote">รายละเอียดเพิ่มเติม (ไม่บังคับ)</label><textarea id="cartNote" name="note" maxlength="180" rows="3" placeholder="เช่น ลงบ่อ 1, ฝากไว้ที่บ่อข้างบ้าน">'+esc(line?.note||'')+'</textarea><p class="muted smalltext">ถ้าต้องการแบ่งสินค้าไปหลายบ่อ ให้เพิ่มเป็นรายการแยกกัน</p><div class="row cart-dialog-total"><strong>ยอดสินค้า</strong><span id="cartSubtotal" aria-live="polite"></span></div><button type="submit" class="cart-dialog-submit">'+(line?'บันทึกรายการ':'เพิ่มลงตะกร้า')+'</button>'+(p.detail&&p.cat!=='สายพาน'?'<details class="product-details"><summary>รายละเอียดสินค้า</summary><p>'+esc(p.detail)+'</p></details>':'')+'</form>';
 refreshCartVariant();
 if(line&&oldRope(line)){
   $('cartQty').value='';
   $('cartQtyLabel').textContent='กรอกจำนวนใหม่ตามหน่วยที่เลือก · เดิม '+fmt(line.qty)+' กก.';
   updateCartSubtotal();
 }
 d.showModal();(variants.length>1?$('cartVariant'):$('cartQty')).focus();
}
function refreshCartVariant(){
 const selected=$('cartVariant')?.value;
 if(selected){const p=products.find(x=>x.id===selected);if(p&&productKey(p)===productKey(dialogProduct))dialogProduct=p}
 if(!dialogProduct)return;
 const p=dialogProduct,qty=$('cartQty'),max=1000-cart.reduce((sum,x,i)=>sum+(x.id===p.id&&i!==editingLine?x.qty:0),0);
 qty.max=max;qty.value=max>0?Math.min(max,Math.max(1,Number(qty.value)||1)):'1';
 const measure=$('ropeMeasure')?.value;
 $('cartQtyLabel').textContent='จำนวน ('+(p.ropeRates?ropeUnit({measure}):productUnit(p))+')';
 $('cartProductInfo').innerHTML=productImage(p)+'<div><strong>'+esc(p.name)+'</strong>'+(p.cat==='สายพาน'?'<small>รหัส '+esc(p.id)+' · ภาพประกอบ</small>':'')+priceDisplay([cartRate(p,{measure})],productUnit(p))+'</div>';
 $('cartItemForm').querySelector('button[type=submit]').disabled=max<1;
 updateCartSubtotal();
}
function updateCartSubtotal(){const q=Number($('cartQty')?.value);if(dialogProduct&&$('cartSubtotal'))$('cartSubtotal').innerHTML=dialogProduct.ropeRates?'รอชั่งน้ำหนักจริง':Number.isInteger(q)&&q>0?priceDisplay([q*dialogProduct.price]):'—'}
function cartPage(){const ready=canOrder();return head('ตะกร้าสินค้า','ตรวจสอบจำนวนและกรอกข้อมูลติดต่อ')+(!cart.length?section(empty('ยังไม่มีสินค้าในตะกร้า')+btn('เลือกสินค้า','nav','shop')):'<div class="split"><div class="panel">'+cart.map((line,i)=>{const p=products.find(p=>p.id===line.id);return '<div class="cartline cartline-detail">'+productImage(p,false,'width="64" height="76" style="object-fit:contain"')+'<div class="grow"><strong>'+esc(p.name)+'</strong><div class="cartline-quantity"><strong>'+fmt(line.qty)+'</strong><span>'+(weighedRope(line)?ropeUnit(line):esc(productUnit(p)))+'</span></div><p class="cartline-unit-price muted">'+(webDiscountPct?'ก่อนลด ':'')+money(cartRate(p,line))+' / '+esc(productUnit(p))+'</p>'+(line.note?'<p class="line-note">'+esc(line.note)+'</p>':'')+'<div class="cartline-actions">'+btn('แก้ไข','cart-edit',i,'secondary small')+btn('ลบ','cart-remove',i,'secondary small')+'</div></div><strong>'+(oldRope(line)?'เลือกจำนวนใหม่':weighedRope(line)?'รอชั่ง':money(p.price*line.qty))+'</strong></div>'}).join('')+btn('+ เพิ่มรายการสินค้า','nav','shop','secondary')+'</div><div class="panel spaced"><h2>สรุปรายการ</h2><div class="row cart-summary-meta"><span>จำนวนทั้งหมด</span><span>'+cartSummary()+'</span></div>'+(knownCartWeight()?'<div class="row cart-summary-meta"><span>น้ำหนักสุทธิ</span><span>'+fmt(weight())+' กก.</span></div>':'')+'<div class="cart-summary-total">'+(cart.some(oldRope)?'รอแก้ไขรายการ':priceSummary(total(),webDiscountPct,cart.some(weighedRope)))+'</div><p class="notebox">ร้านจะโทรยืนยันรายการ รอบรถและความปลอดภัยก่อนจัดส่ง ไม่มีการตัดเงินออนไลน์</p>'+(cart.some(oldRope)?'<p class="notebox">กรุณาแก้ไขเชือกที่ระบุเป็นกิโลกรัม เลือกเมตรหรือยกม้วนแล้วกรอกจำนวนใหม่</p>':ready?checkoutFields():'<p class="notebox">กรุณาติดต่อร้านเพื่อสั่งซื้อ</p>')+'</div></div>')}
function profile(){if(me.role!=='customer')return loginPage();const m=me.member;return head('บัญชีลูกค้า','เข้าสู่ระบบแล้ว เลือกสินค้าและกรอกข้อมูลติดต่อ')+section('<div class="loginbox spaced"><div class="row"><h2>'+esc(me.name)+'</h2>'+(m.status==='rejected'?badge(m.status):'<span class="pill">พร้อมสั่งซื้อ</span>')+'</div>'+(m.customer_code?'<p>รหัสลูกค้า: '+esc(m.customer_code)+'</p>':'')+'<p class="notebox">'+(m.status==='rejected'?'บัญชีนี้ถูกระงับการสั่งซื้อ กรุณาติดต่อร้าน':'ร้านจะโทรสอบถามจุดจัดส่งของแต่ละคำสั่งซื้อ')+'</p>'+(canOrder()?btn(count()?'ไปตะกร้าสินค้า':'เลือกสินค้า','nav',count()?'cart':'shop'):'')+'</div>')}
function ordersPage(){const admin=isStaff();return head(admin?'จัดการคำสั่งซื้อ':'คำสั่งซื้อของฉัน',admin?(liveMode?'คำขอจริง':'คำขอทดลอง')+' จากลูกค้า · โทรยืนยันรายการก่อนจัดส่ง':(me.member?.loginMethod==='guest'||me.role==='guest'?'ประวัติคำสั่งซื้อบนเบราว์เซอร์นี้ · ใช้ได้ 7 วัน หากล้างคุกกี้ต้องติดต่อร้าน':'ตรวจสอบสถานะคำขอสั่งซื้อและการจัดส่ง'))+(admin?section('<div class="row"><strong>รอโทรยืนยัน '+records.filter(o=>o.status==='pending').length+' ออเดอร์</strong>'+btn('แจ้งเตือนมือถือ','push-settings','','secondary')+btn('รีเฟรชออเดอร์','nav','orders','secondary small')+'</div>'):'')+section(me.role==='guest'?empty('ยังไม่มีคำสั่งซื้อในเบราว์เซอร์นี้'):records.length?table(['รายการ','สินค้า / สถานที่','น้ำหนัก','ยอดสินค้า','สถานะ',...(admin?['ดำเนินการ']:[])],records.map((o,n)=>'<tr id="order-'+esc(o.id)+'"><td><strong>'+esc(o.id)+'</strong><br><span class="tiny muted">'+new Date(o.created_at).toLocaleDateString('th-TH')+'</span></td><td class="orderitems">'+o.items.map(p=>'<div class="order-product-line">'+esc(p.name)+' × '+p.qty+' '+esc(productUnit(p))+(weighedRope(p)?'<br><small>'+money(p.price)+'/กก. · '+(p.grams?fmt(p.grams/1000)+' กก. = '+money(p.amount):'รอชั่ง')+'</small>':'')+(p.note?'<p class="line-note">'+esc(p.note)+'</p>':'')+'</div>').join('')+(o.farm?'<hr>'+esc(o.farm)+' · '+(admin&&/^0[0-9]{8,9}$/.test(o.phone)?'<a href="tel:'+esc(o.phone)+'">'+esc(o.phone)+'</a>':esc(o.phone))+'<br>'+esc(o.area)+' '+esc(o.address):'')+'<br><small>'+esc(o.delivery)+(o.payment_method?' · '+esc(o.payment_method):'')+'</small></td><td>'+(waiting(o)?'รอชั่ง':o.items.some(p=>p.kg==null&&!p.grams)?'ไม่ระบุครบ':fmt(o.weight)+' กก.')+'</td>'+'<td>'+orderSummary(o)+'</td>'+'<td>'+badge(o.status,true)+(admin&&o.changed_by?'<br><small class="muted">โดย '+esc(o.changed_by)+'</small>':'')+'</td>'+(admin?'<td>'+orderAction(o,n,admin)+'</td>':'')+'</tr>').join('')):empty('ยังไม่มีคำสั่งซื้อ'))}
function lineNoticeLabel(o){
 const states={pending:'LINE: รอส่ง',sending:'LINE: กำลังส่ง',accepted:'LINE: รับคำขอส่งแล้ว',failed:'LINE: ส่งไม่สำเร็จ',unconfigured:'LINE: ยังไม่ได้เชื่อม'};
 return states[o.line_notice]?'<p class="smalltext muted">'+esc(states[o.line_notice])+'</p>':'';
}
async function showLineSettings(command=''){
 const settings=await api('line-order-settings'),d=$('lineSettingsDialog');
 d.innerHTML='<div class="spaced"><div class="row"><h2 id="lineSettingsTitle">แจ้งเตือนออเดอร์ผ่าน LINE</h2>'+btn('ปิด','line-close','','secondary small')+'</div><p class="notebox">'+(!settings.configured?'ยังไม่ได้ตั้งค่า LINE Messaging API':settings.paired?'เชื่อมกลุ่ม LINE แล้ว':'ยังไม่ได้เชื่อมกลุ่ม LINE')+'</p><p>แจ้งเลขที่คำสั่งซื้อและยอดสินค้าในกลุ่มครอบครัว ไม่ส่งเบอร์โทรหรือที่อยู่ลูกค้า</p>'+(settings.configured?'<p class="smalltext">เพิ่ม LINE OA เข้ากลุ่มครอบครัว แล้วสร้างรหัสเชื่อมกลุ่ม (อายุ 10 นาที)</p>'+btn(settings.paired?'สร้างรหัสเปลี่ยนกลุ่ม':'สร้างรหัสเชื่อมกลุ่ม','line-pair')+(command?'<label for="linePairCode">ส่งข้อความนี้ในกลุ่ม LINE ที่ต้องการเชื่อม</label><input id="linePairCode" readonly value="'+esc(command)+'"><p class="smalltext muted">หลังส่งข้อความแล้ว กดตรวจสอบสถานะ ไม่ควรเผยแพร่รหัสนี้ภายนอกกลุ่ม</p>':'')+btn('ตรวจสอบสถานะ','line-settings','','secondary')+(settings.paired?btn('ส่งข้อความทดสอบ','line-test','','secondary')+btn('ยกเลิกการเชื่อมกลุ่ม','line-disconnect','','danger small'):''):'<p class="smalltext muted">ต้องสร้าง LINE OA เปิด Messaging API และตั้งค่า Channel secret กับ Channel access token ฝั่งเซิร์ฟเวอร์ก่อน</p>')+'<p id="lineSettingsError" class="order-error" role="alert" hidden></p></div>';
 if(!d.open)d.showModal();
}
function showOrderSuccess(id,isPilot){
 const d=$('orderSuccessDialog');
 $('orderSuccessTitle').textContent=isPilot?'ส่งคำสั่งซื้อทดลองสำเร็จ':'ส่งคำสั่งซื้อสำเร็จ';
 $('orderSuccessNumber').textContent='เลขที่คำสั่งซื้อ: '+id;
 $('orderSuccessTestNote').hidden=!isPilot;
 if(typeof d.showModal==='function')d.showModal();else d.setAttribute('open','');
}
let reviewedOrder;
function showWeights(o){
 reviewedOrder=o;
 const dialog=$('orderConfirmDialog');
 dialog.innerHTML='<div class="spaced"><h2 id="orderConfirmTitle">ชั่งเชือก · '+esc(o.id)+'</h2>'+
 ropeItems(o).map((p,i)=>'<label>'+ (i+1)+'. '+esc(p.name)+' · '+fmt(p.qty)+' '+esc(p.unit)+(p.note?'<br>'+esc(p.note):'')+'<br>น้ำหนักรวมของรายการนี้ (กก.) · '+money(p.price)+'/กก.<input class="ropeWeight" type="number" inputmode="decimal" min="0.001" max="1000" step="0.001" required placeholder="เช่น 0.800" value="'+(p.grams?p.grams/1000:'')+'"><output></output></label>').join('')+
 '<div id="weighTotal" aria-live="polite"></div><div class="row">'+btn('กลับ','close-confirm','','secondary')+btn('บันทึกน้ำหนัก','save-weight')+'</div></div>';
 dialog.querySelectorAll('.ropeWeight').forEach(input=>input.oninput=previewWeight);
 previewWeight();
 dialog.showModal();
}
function previewWeight(){
 const dialog=$('orderConfirmDialog'),o=reviewedOrder,rope=ropeItems(o);
 let total=o.items.filter(p=>!weighedRope(p)).reduce((sum,p)=>sum+p.price*p.qty*100,0);
 const grams=Array.from(dialog.querySelectorAll('.ropeWeight'),(input,i)=>{
   const g=input.validity.valid?Math.round(input.valueAsNumber*1000):0;
   const cents=Math.round(rope[i].price*g/10);
   input.nextElementSibling.textContent=g?money(cents/100):'กรอกน้ำหนักจริงไม่เกิน 3 ตำแหน่ง';
   total+=cents;
   return g;
 });
 const valid=grams.length===rope.length&&grams.every(g=>g>0);
 $('weighTotal').innerHTML=valid?priceSummary(total/100,o.items[0]?.discountPct??0):'รอชั่งให้ครบทุกรายการ';
 dialog.querySelector('[data-action="save-weight"]').disabled=!valid;
 return grams;
}
function showOrderConfirmation(o){
 reviewedOrder=o;
 const dialog=$('orderConfirmDialog');
 dialog.innerHTML='<div class="spaced"><h2 id="orderConfirmTitle">ยืนยันหลังโทร</h2><p>ออเดอร์ <strong>'+esc(o.id)+'</strong> · '+esc(o.farm||'ลูกค้า')+'</p><div>'+orderSummary(o)+'</div><p>'+ (pilotMode?'ยืนยันว่าได้ทดลองตรวจสอบรายการแล้ว':'ยืนยันว่าได้โทรตรวจสอบรายการกับลูกค้าแล้ว')+'</p><p id="confirmOrderError" class="order-error" role="alert" hidden></p><div class="row confirm-actions">'+btn('กลับ','close-confirm','','secondary')+btn('ยืนยันออเดอร์','confirm-after-call',o.id)+'</div></div>';
 if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');
}
function closeOrderConfirmation(){const d=$('orderConfirmDialog');if(d.open){if(typeof d.close==='function')d.close();else d.removeAttribute('open')}}
function orderAction(o,n,admin){if(!admin)return '';if(o.status==='pending')return (ropeItems(o).length?btn(waiting(o)?'ชั่งเชือก':'แก้น้ำหนัก','weigh',n,'small')+' ':'')+(waiting(o)?'':btn('ยืนยันหลังโทร','order-status',n+':confirmed','small'))+' '+btn('ยกเลิก','order-status',n+':cancelled','danger small');if(['confirmed','assigned'].includes(o.status))return btn(o.delivery==='รับที่ร้าน'?'รับแล้ว':'ส่งแล้ว','order-status',n+':delivered','small')+' '+btn('ยกเลิก','order-status',n+':cancelled','danger small');return ''}
function members(){return head('ฐานลูกค้า CRM','แสดงข้อมูลติดต่อจากออเดอร์ล่าสุด (หรือข้อมูลเดิมหากยังไม่มีออเดอร์) · เชื่อมรหัสลูกค้าเดิมได้')+section(records.length?table(['สมาชิก','ฟาร์ม · ติดต่อล่าสุด','พื้นที่ / ที่อยู่ล่าสุด','รหัสลูกค้าเดิม','สถานะ','ดำเนินการ'],records.map((m,n)=>'<tr><td>'+esc(m.display_name)+'</td><td>'+esc(m.farm||'ยังไม่กรอก')+'<br>'+esc(m.phone)+'</td><td class="orderitems">'+esc(m.area)+' '+esc(m.address)+'</td><td><input id="code'+n+'" value="'+esc(m.customer_code)+'" maxlength="80" placeholder="รหัส SeniorSoft"></td><td>'+badge(m.status)+'</td><td>'+btn('ตรวจสอบแล้ว','review',n+':approved','small')+' '+btn('ยังไม่ตรวจสอบ / ปลดระงับ','review',n+':pending','secondary small')+' '+btn('ระงับการสั่งซื้อ','review',n+':rejected','danger small')+'</td></tr>').join('')):empty('ยังไม่มีสมาชิกในโหมดนี้'))}
function staff(){return head('จัดการบัญชีครอบครัว','เฉพาะเจ้าของบัญชีหลัก · เพิ่ม Gmail ของสมาชิกครอบครัว')+section('<form id="staffForm" class="formgrid"><div><label>Gmail สมาชิกครอบครัว</label><input name="email" type="email" required placeholder="example@gmail.com"><input type="hidden" name="role" value="family"></div><div><label>&nbsp;</label><button type="submit">เพิ่มบัญชีครอบครัว</button></div></form><hr>'+ (records.length?table(['อีเมล','สิทธิ์','จัดการ'],records.map((s,n)=>'<tr><td>'+esc(s.email)+'</td><td>'+esc(s.connected?'เชื่อม Google แล้ว':'รอเข้าสู่ระบบครั้งแรก')+'</td><td>'+btn('ถอนสิทธิ์','remove-staff',n,'danger small')+'</td></tr>').join('')):empty('ยังไม่ได้เพิ่มบัญชีครอบครัว')))}
function readinessPage(){return head('ความพร้อมเปิดระบบ','เฉพาะเจ้าของร้าน · แยกข้อมูลตามโหมดจากฐานข้อมูล')+section('<div class="grid"><div class="stat"><div class="label">สมาชิกทดลอง</div><div class="value">'+fmt(readiness.testMembers||0)+'</div></div><div class="stat"><div class="label">คำสั่งซื้อทดลอง</div><div class="value">'+fmt(readiness.testOrders||0)+'</div></div><div class="stat"><div class="label">สมาชิกใช้งานจริง</div><div class="value">'+fmt(readiness.liveMembers||0)+'</div></div><div class="stat"><div class="label">คำสั่งซื้อจริง</div><div class="value">'+fmt(readiness.liveOrders||0)+'</div></div></div><hr><p>LINE Login: '+(readiness.lineReady?'ตั้งค่าครบ (ต้องทดสอบกับลูกค้าภายนอก)':'ยังไม่ครบ')+'</p><p>ข้อมูลเดิมถูกเก็บในโหมดทดลอง และไม่ปะปนกับโหมดจริงเมื่อเปิดใช้งาน</p><p class="notebox">ก่อนเปิดจริง: เจ้าของตรวจเอกสาร ระยะเวลาเก็บข้อมูล และเงื่อนไขคืนสินค้า, ตรวจสิทธิ์พนักงาน, ทดสอบผู้ใช้ภายนอกและการสำรองข้อมูล, ตรวจสต็อกและข้อกำหนดขนส่งสินค้า</p><p><a href="/privacy.html" target="_blank" rel="noopener">ตรวจนโยบายความเป็นส่วนตัว</a> · <a href="/terms.html" target="_blank" rel="noopener">ตรวจเงื่อนไขการสั่งซื้อ</a></p>')}
async function loadView(v){if(!canView(v))return;view=v;records=[];render();try{if(v==='orders'||v==='myorders'){if(me.role!=='guest')records=(await api('orders')).orders}else if(v==='members')records=(await api('members')).members;else if(v==='staff')records=(await api('staff')).staff;else if(v==='readiness')readiness=await api('readiness');render()}catch(e){toast(e.message)}}
async function refreshMe(){const r=await api('me');me=r.identity;lineReady=r.lineReady;otpReady=r.otpReady;liveMode=r.liveMode;pilotMode=r.pilotMode;policyVersion=r.policyVersion;termsVersion=r.termsVersion;const oldMode=localStorage.getItem('lamai-cart-mode');const newMode=liveMode?'live':'test';if(oldMode!==newMode){cart=[];orderKey='';checkoutDraft=newDraft();cartSave();localStorage.setItem('lamai-cart-mode',newMode)}}
document.addEventListener('change',e=>{if(['cartVariant','ropeMeasure'].includes(e.target.id)){refreshCartVariant();if(e.target.id==='ropeMeasure'){$('cartQty').value='';$('cartQty').focus()}}});
document.addEventListener('input',e=>{if(e.target.id==='cartQty')updateCartSubtotal();if(['ship_farm','ship_phone'].includes(e.target.id)){checkoutDraft[e.target.id]=e.target.value;orderKey=''}if(e.target.id==='search'){search=e.target.value;refreshCatalog()}});
document.addEventListener('click',async e=>{const t=e.target.closest('[data-action]');if(!t||busy)return;const a=t.dataset.action,v=t.dataset.value;if(a==='nav'){await loadView(v);window.scrollTo(0,0);return}if(a==='scroll'){$('catalog')?.scrollIntoView({behavior:'smooth'});return}if(a==='otp-reset'){otpSent=false;otpPhone='';render();return}if(a==='category'){selectCategory(v);return}if(a==='add'){openCartDialog(v);return}if(a==='cart-edit'){const i=Number(v);if(cart[i])openCartDialog(cart[i].id,i);return}if(a==='cart-remove'){cart.splice(Number(v),1);orderKey='';cartSave();render();return}if(a==='cart-close'){$('cartDialog').close();return}if(a==='cart-step'){const q=$('cartQty');q.value=Math.min(Number(q.max),Math.max(1,(Number(q.value)||1)+Number(v)));updateCartSubtotal();return}
  busy=true;t.disabled=true;try{if(a==='weigh'){showWeights(records[v])}else if(a==='save-weight'){
 const o=reviewedOrder;
 await api('order-update',{action:'weigh',id:o.id,grams:previewWeight(),previous:previousWeights(o)});
 closeOrderConfirmation();await loadView('orders');toast('บันทึกน้ำหนักแล้ว กรุณาโทรแจ้งยอดก่อนยืนยัน')
 }else if(a==='push-settings'){await showPushSettings()}else if(a==='push-close'){$('pushSettingsDialog').close()}else if(a==='push-enable'){await enablePush()}else if(a==='push-disable'){await disablePush();await showPushSettings()}else if(a==='push-test'){const sub=await currentPush();if(!sub)throw new Error('กรุณาเปิดแจ้งเตือนก่อน');await api('push-test',{endpoint:sub.endpoint});toast('บริการ Push รับข้อความทดสอบแล้ว กรุณาตรวจสอบบนเครื่องนี้')}else if(a==='line-settings'){await showLineSettings()}else if(a==='line-close'){$('lineSettingsDialog').close()}else if(a==='line-pair'){const r=await api('line-order-pair',{});await showLineSettings(r.command)}else if(a==='line-disconnect'){if(!confirm('ยกเลิกการแจ้งเตือนเข้ากลุ่ม LINE นี้ใช่ไหม?'))return;await api('line-order-disconnect',{});await showLineSettings()}else if(a==='line-test'){await api('line-order-test',{});alert('LINE รับคำขอส่งข้อความทดสอบแล้ว กรุณาตรวจสอบในกลุ่ม')}else if(a==='line-retry'){await api('line-order-retry',{id:v});await loadView('orders');toast('LINE รับคำขอส่งแล้ว')}else if(a==='admin-logout'){await disablePush().catch(()=>{});await api('admin-logout',{});location.href='/admin';return}else if(a==='logout'){if(me.member?.loginMethod==='guest'&&!confirm('ปิดการเข้าถึงประวัติบนเบราว์เซอร์นี้? คำสั่งซื้อเดิมยังอยู่ที่ร้าน'))return;checkoutDraft=newDraft();orderKey='';await api('logout',{});await refreshMe();await loadView('shop')}else if(a==='checkout'){const d=checkoutDraft;if(!d.ship_farm.trim()||!/^0[0-9]{8,9}$/.test(d.ship_phone.replace(/[ -]/g,'')))return toast('กรุณากรอกชื่อผู้รับและเบอร์โทรให้ถูกต้อง');if(!confirm(pilotMode?'ยืนยันคำสั่งซื้อทดลอง (ไม่มีการจ่ายเงินหรือจัดส่งจริง)?':'ส่งคำขอสั่งซื้อให้ร้านตรวจสอบใช่หรือไม่?'))return;orderKey=orderKey||crypto.randomUUID();if(me.role==='guest'){await api('guest-session',{});await refreshMe();if(me.role!=='customer')throw new Error('เบราว์เซอร์ไม่สามารถบันทึกประวัติได้ กรุณาเปิดใช้งานคุกกี้และลองใหม่')}const r=await api('orders',{items:cart.map(({id,qty,note,measure})=>({id,qty,note,measure})),delivery:'รอร้านจัดรอบรถ',ship_farm:d.ship_farm,ship_phone:d.ship_phone,privacy_version:policyVersion,terms_version:termsVersion,request_key:orderKey});showOrderSuccess(r.id,pilotMode);cart=[];orderKey='';checkoutDraft=newDraft();cartSave();await refreshMe();await loadView('myorders')}else if(a==='review'){const [n,status]=v.split(':');await api('member-review',{id:records[n].id,status,customer_code:$('code'+n).value});await loadView(view);toast('บันทึกสถานะแล้ว')}else if(a==='close-confirm'){closeOrderConfirmation()}else if(a==='confirm-after-call'){if(!isStaff())throw new Error('ไม่มีสิทธิ์');const err=$('confirmOrderError');if(err)err.hidden=true;try{await api('order-update',{id:v,status:'confirmed',previous:previousWeights(reviewedOrder)})}catch(e){if(err){err.textContent=e.message;err.hidden=false;return}throw e}closeOrderConfirmation();await loadView('orders');toast('ยืนยันออเดอร์แล้ว')}else if(a==='order-status'){const [n,status]=v.split(':');if(status==='confirmed'&&records[n]?.status==='pending'){showOrderConfirmation(records[n]);return;}const o=records[n];if(status==='cancelled'&&!confirm('ยกเลิกออเดอร์นี้ใช่หรือไม่?'))return;await api('order-update',{id:o.id,status});await loadView(view);toast(status==='cancelled'?'ยกเลิกออเดอร์แล้ว':'อัปเดตสถานะแล้ว')}else if(a==='remove-staff'){if(!confirm('ถอนสิทธิ์บัญชีนี้?'))return;await api('staff-save',{email:records[v].email,role:'remove'});await loadView(view);toast('ถอนสิทธิ์แล้ว')}}catch(e){const err=$('lineSettingsError');if(a.startsWith('line-')&&$('lineSettingsDialog')?.open&&err){err.textContent=e.message;err.hidden=false}else toast(e.message)}finally{busy=false;t.disabled=false}});
document.addEventListener('submit',async e=>{
 if(e.target.id==='cartItemForm'){e.preventDefault();if(busy||!dialogProduct)return;const q=Number($('cartQty').value),note=$('cartNote').value.trim();if(!Number.isInteger(q)||q<1||q>Number($('cartQty').max)||note.length>180)return toast('กรุณาตรวจสอบจำนวนและรายละเอียด');const line={id:dialogProduct.id,qty:q,note};if(dialogProduct.ropeRates)line.measure=$('ropeMeasure').value;if(editingLine<0)cart.push(line);else cart[editingLine]=line;orderKey='';cartSave();$('cartDialog').close();render();toast('บันทึกรายการในตะกร้าแล้ว');return}
 if(!['profileForm','staffForm','otpStartForm','otpCheckForm'].includes(e.target.id))return;e.preventDefault();if(busy)return;busy=true;
 const submit=e.target.querySelector('button[type=submit]');if(submit)submit.disabled=true;
 try{
  const b=Object.fromEntries(new FormData(e.target));
  if(e.target.id==='otpStartForm'){await api('otp/start',b);otpPhone=b.phone;otpSent=true;render();toast('ส่งรหัสแล้ว กรุณาตรวจสอบ SMS')}
  else if(e.target.id==='otpCheckForm'){await api('otp/check',b);otpSent=false;otpPhone='';await refreshMe();await loadView(count()?'cart':'shop');toast('เข้าสู่ระบบสำเร็จ')}
  else if(e.target.id==='profileForm'){await api('profile',b);await refreshMe();if(canOrder()&&count()){await loadView('cart')}else render();toast(canOrder()?'บันทึกแล้ว สั่งซื้อได้ทันที':'บันทึกเรียบร้อย')}
  else{await api('staff-save',b);await loadView('staff');toast('บันทึกเรียบร้อย')}
 }catch(e){toast(e.message)}finally{busy=false;if(submit)submit.disabled=false}
});
(async()=>{try{const p=await api('products');products=p.products;webDiscountPct=p.webDiscountPct??0;cleanCart();cartSave();await refreshMe();if(location.pathname==='/admin'&&['owner','family'].includes(me.role)){await loadView('orders');const params=new URLSearchParams(location.search);let id=params.get('order'),contact=params.get('contact')==='1';try{if(!id){id=sessionStorage.getItem('jjall-notice-order');contact=Boolean(id)}sessionStorage.removeItem('jjall-notice-order')}catch{}if(id){document.getElementById('order-'+id)?.scrollIntoView({block:'center'});const order=records.find(o=>o.id===id);if(order&&contact)showOrderContact(order);else if(contact&&!order)toast('ไม่พบออเดอร์นี้ในรายการปัจจุบัน')}return}const login=new URLSearchParams(location.search).get('login');if(login==='ok'&&me.role==='customer')view=count()?'cart':'shop';if(login==='failed'){const reason=new URLSearchParams(location.search).get('reason')||'';msg='เข้าสู่ระบบ LINE ไม่สำเร็จ กรุณาลองใหม่'+(/^[a-z0-9_]{1,50}$/.test(reason)?' (รหัสตรวจสอบ: '+reason+')':'')}if(login==='setup')msg='LINE Login ยังไม่ได้ตั้งค่าครบ';if(login==='already')msg='กรุณาใช้บัญชีผู้ทดสอบที่ไม่ใช่บัญชีเจ้าของร้าน';render()}catch(e){$('app').innerHTML='<main class="content"><div class="panel"><h2>ระบบอยู่ระหว่างเตรียมการ</h2><p>'+esc(e.message)+'</p><a class="subtlelink" href="/">ลองใหม่</a></div></main>'}})();

async function currentPush(){const reg=await jjallRegistration;return reg&&'pushManager' in reg?reg.pushManager.getSubscription():null}
async function showPushSettings(){
 const d=$('pushSettingsDialog');
 const supported='Notification' in window&&'PushManager' in window&&!!(await jjallRegistration);
 const sub=supported?await currentPush():null;
 const enabled=sub? (await api('push-status',{endpoint:sub.endpoint})).enabled:false;
 d.innerHTML='<div class="spaced"><div class="row"><h2 id="pushTitle">แจ้งเตือนออเดอร์บนมือถือ</h2>'+btn('ปิด','push-close','','secondary small')+'</div><p class="notebox">'+(enabled?'เปิดรับแจ้งเตือนบนเครื่องนี้แล้ว':!supported?'เบราว์เซอร์นี้ยังไม่รองรับ Push ในรูปแบบปัจจุบัน':Notification.permission==='denied'?'การแจ้งเตือนถูกปิดในตั้งค่าอุปกรณ์':'ยังไม่ได้เปิดแจ้งเตือนบนเครื่องนี้')+'</p><p>iPhone: เปิด jjall.co/admin ใน Safari แล้วกดแชร์ → เพิ่มไปยังหน้าจอโฮม จากนั้นเปิดไอคอน JJAll และเข้าสู่ระบบ Google<br>Android: เปิดใน Chrome แล้วเลือกติดตั้งแอปหรือเพิ่มไปยังหน้าจอหลัก</p><p>ตั้งค่าแยกทุกเครื่อง ทุกบัญชีครอบครัวสามารถเปิดรับได้ แจ้งชื่อผู้สั่ง จำนวนรวม ยอดเงิน และเบอร์โทร ซึ่งอาจปรากฏบนหน้าจอล็อก กรุณาตั้งค่าให้แสดงตัวอย่างการแจ้งเตือนเมื่อปลดล็อกเท่านั้น</p>'+(supported?(enabled?btn('ส่งแจ้งเตือนทดสอบ','push-test')+btn('ปิดแจ้งเตือนบนเครื่องนี้','push-disable','','secondary'):btn('เปิดรับแจ้งเตือน','push-enable')):'')+'</div>';
 if(!d.open)d.showModal();
}
async function enablePush(){
 // Call permission directly from the user's button gesture (not on page load).
 if(await Notification.requestPermission()!=='granted')throw new Error('ยังไม่ได้อนุญาตแจ้งเตือน กรุณาตรวจสอบการตั้งค่า');
 const reg=await jjallRegistration;if(!reg)throw new Error('ไม่สามารถเปิดระบบแจ้งเตือนบนเครื่องนี้');
 const settings=await api('push-settings');const key=Uint8Array.from(atob(settings.publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
 let sub=await reg.pushManager.getSubscription();if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
 try{await api('push-subscribe',sub.toJSON())}catch(e){await sub.unsubscribe();throw e}
 await showPushSettings();toast('เปิดรับแจ้งเตือนแล้ว');
}
async function disablePush(){
 const sub=await currentPush();if(!sub)return;
 try{await api('push-unsubscribe',{endpoint:sub.endpoint})}finally{await sub.unsubscribe()}
}

function showOrderContact(o){
 const d=$('orderContactDialog');
 if(!d||!isStaff())return;
 const qty=o.items.reduce((n,p)=>n+p.qty,0),units=new Set(o.items.map(productUnit)),unit=units.size===1?[...units][0]:'หน่วย';
 const phone=/^0[0-9]{8,9}$/.test(o.phone)?o.phone:'';
 d.innerHTML='<div class="spaced"><h2 id="orderContactTitle">ติดต่อผู้สั่งซื้อ</h2><p class="muted">'+esc(o.id)+'</p><strong>'+esc(o.farm||'ลูกค้า')+'</strong><div class="cart-summary-total"><strong>'+(ropeItems(o).length&&units.size>1?o.items.length+' รายการ':fmt(qty)+' '+esc(unit))+'</strong><div>'+orderSummary(o)+'</div></div>'+(phone?'<a class="btn" href="tel:'+esc(phone)+'">โทร '+esc(phone)+'</a>':'<p>ไม่มีเบอร์โทรที่ใช้ได้</p>')+(pilotMode?'<p class="notebox">โหมดทดลอง โปรดโทรเฉพาะเบอร์ของผู้ทดสอบที่รู้จักเท่านั้น</p>':'')+'<form method="dialog"><button class="secondary" type="submit">ดูรายละเอียดออเดอร์</button></form></div>';
 d.showModal();
}
