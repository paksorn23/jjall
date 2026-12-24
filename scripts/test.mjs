import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('drizzle/0000_lamai.sql','utf8'));db.exec(readFileSync('drizzle/0001_phone_otp.sql','utf8'));
db.exec(readFileSync('drizzle/0002_go_live.sql','utf8'));
db.exec(readFileSync('drizzle/0003_payment_method.sql','utf8'));
db.exec(readFileSync('drizzle/0004_stock.sql','utf8'));
db.exec(readFileSync('drizzle/0005_family_google.sql','utf8'));
db.exec(readFileSync('drizzle/0006_order_stock.sql','utf8'));
db.exec(readFileSync('drizzle/0007_disable_order_stock.sql','utf8'));
db.exec(readFileSync('drizzle/0008_line_order_notifications.sql','utf8'));
db.exec(readFileSync('drizzle/0009_web_push.sql','utf8'));
const DB={prepare(sql){return {bind(...params){return {first:async()=>db.prepare(sql).get(...params)||null,all:async()=>({results:db.prepare(sql).all(...params)}),run:async()=>({meta:{changes:Number(db.prepare(sql).run(...params).changes)}})}}}}};
const worker=(await import('../dist/server/index.js')).default;
const env={DB,LAMAI_OWNER_EMAIL:'owner@example.test',OTP_SMS_ENABLED:'true',TWILIO_ACCOUNT_SID:'AC'+'a'.repeat(32),TWILIO_AUTH_TOKEN:'test-secret',TWILIO_VERIFY_SERVICE_SID:'VA'+'b'.repeat(32)};
const owner={'oai-authenticated-user-id':'owner-id','oai-authenticated-user-email':'owner@example.test'};
const staffToken='a'.repeat(64);const staff={cookie:'__Host-jjall_admin='+staffToken};
const legacyStaff={'oai-authenticated-user-id':'staff-id','oai-authenticated-user-email':'staff@example.test'};
const hex=async t=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))).toString('hex');
env.GOOGLE_CLIENT_ID='mock-google-client';env.GOOGLE_CLIENT_SECRET='mock-google-secret';env.GOOGLE_OWNER_EMAIL='primary@gmail.com';
const driver={'oai-authenticated-user-id':'driver-id','oai-authenticated-user-email':'driver@example.test'};
const outsider={'oai-authenticated-user-id':'other-id','oai-authenticated-user-email':'other@example.test'};
const request=(path,headers={},body)=>worker.fetch(new Request('https://jjall.co'+path,{headers:{...headers,...(body===undefined?{}:{origin:'https://jjall.co','content-type':'application/json'})},...(body===undefined?{}:{method:'POST',body:JSON.stringify(body)})}),env);
const check=async(path,headers,body,status)=>{const r=await request(path,headers,body);assert.equal(r.status,status,path+' '+await r.clone().text());return r};
// The storefront and staff sign-in share the same accessible vector wordmark.
const wordmark=/<svg class="jjall-logo"[^>]*aria-label="JJALL"[^>]*>.*?<\/svg>/;
const shopLogo=(await (await request('/app.js')).text()).match(wordmark)?.[0];
assert.ok(shopLogo);
assert.equal((await (await request('/admin')).text()).match(wordmark)?.[0],shopLogo);
assert.match(await (await request('/style.css')).text(),/\.jjall-logo\s*\{[^}]*color: #fff/);
const catalogue=(await (await request('/api/products')).json()).products;
// Exercise the storefront rendering with the actual catalog, without starting network calls.
const storefront=readFileSync('frontend/app.js','utf8').split("document.addEventListener('change'")[0];
const renderDiscount=runInNewContext(storefront+';priceSummary',{window:{addEventListener(){}},location:{pathname:'/'}});
assert.match(renderDiscount(1000,5),/ก่อนลด ฿1,000.*ส่วนลด 5% −฿50.*ยอดสุทธิ ฿950/);
assert.match(renderDiscount(310.5,5),/฿294.97/);
assert.match(renderDiscount(0,5,true),/รอชั่งเชือก/);
assert.equal(renderDiscount(1000,0),'฿1,000');
const renderPrices=runInNewContext(storefront+`
 (pct,prices)=>{webDiscountPct=pct;return priceDisplay(prices,'กก.')}
`,{window:{addEventListener(){}},location:{pathname:'/'}});
assert.match(renderPrices(5,[170]),/<del[^>]*>฿170<\/del>.*ลด 5%.*฿161\.50.*กก./);
assert.match(renderPrices(5,[170,150]),/฿150.*฿170.*฿142.5.*฿161.5/);
assert.match(renderPrices(5,[76.5]),/฿72.67/);
assert.doesNotMatch(renderPrices(0,[170]),/<del|ลด 0%/);
const searchUI=runInNewContext(storefront+`
 products=data;
 (term,category)=>{search=term;cat=category;return {html:productCards(),active:activeCategory()}}
`,{data:catalogue,window:{addEventListener(){}},location:{pathname:'/'}});
const joints=searchUI(' ข้อต่อ ','สายพาน');
assert.equal(joints.active,'ทั้งหมด');
assert.equal(joints.html.split('<article').slice(1).filter(card=>!/PIPE-[st][0-9]/.test(card)).length,2);
assert.match(joints.html,/SH-27070187358/);
assert.match(joints.html,/CAT-PIPE-JOINT-25/);
assert.equal(joints.html,searchUI('ข้อต่อ','ทั้งหมด').html);
assert.equal(searchUI('  ','สายพาน').active,'สายพาน');
assert.doesNotMatch(searchUI('','สายพาน').html,/ข้อต่อเหล็ก/);
assert.match(searchUI('bbcfm035','อะไหล่และข้อต่อ').html,/FM-30/);
assert.doesNotMatch(searchUI('FM37','ทั้งหมด').html,/FM-37\.5/);
assert.match(searchUI('UN 3378','สายพาน').html,/8450010050250/);
console.log('PASS: global product search, category reset, exact belt sizes and detail fallback');
assert.equal((await (await request('/api/products')).json()).webDiscountPct,5);
const pipeProducts=catalogue.filter(p=>p.group?.startsWith('PIPE-'));
const pipeGroups=JSON.parse(readFileSync('worker/pipes.json','utf8'));
for(const [brand,cards,variants] of [['SCG',399,3118],['ท่อน้ำไทย',226,2954]]){
 assert.equal(searchUI('',brand).html.split('<article').length-1,cards);
 assert.equal(pipeProducts.filter(p=>p.cat===brand).length,variants);
}
assert.equal(pipeProducts.length,pipeGroups.reduce((n,g)=>n+g[5].length,0));
assert.equal(catalogue.length,505+pipeProducts.length);
assert(pipeProducts.every(p=>Number.isFinite(p.price)&&p.price>0&&p.variant&&p.unit&&p.kg===null));
assert.equal(new Set(pipeProducts.map(p=>p.name)).size,pipeProducts.length);
const pipeOption=(key,variant)=>pipeProducts.find(p=>p.group==='PIPE-'+key&&p.variant===variant);
// Page/table references from the supplier PDFs, before the cart discount.
for(const [key,variant,price] of [
 ['s8-6','55 มม.',141],['s8-7','55 มม.',141],['s63-5','20 มม.',8.4],
 ['s34-6','18 × 15-18-20 มม.',15.6],['s52-5','16×2, 20, 25 มม.',99.56],
 ['s52-7','20×2, 25×2 มม.',128.85],['s53-5','16-20-25 มม.',28.89],
 ['s74-3','160 มม.',14855.88],['s82-7','110 มม. EPDM',107],
 ['t15-4','100 × 65 มม.',764],['t15-5','55 × 35 มม.',144],
 ['t15-5','200 × 125 มม.',2100]
])assert.equal(pipeOption(key,variant)?.price,price,key+' '+variant);
for(const [key,size,price] of [['t34-4','80 × 200',760],['t35-1','70 × 200',1670]]){
 const variants=pipeProducts.filter(p=>p.group==='PIPE-'+key&&p.variant.startsWith(size+' ซม.'));
 assert.equal(variants.length,5);
 assert(variants.every(p=>p.price===price));
}
assert.equal(pipeOption('t15-4','100 × 55 มม.'),undefined);
assert.equal(pipeOption('t15-5','55 × 25 มม.'),undefined);
const plainPipe=pipeOption('s4-0','18 มม. (1/2 นิ้ว) ชั้น 7');
const socketPipe=pipeOption('t3-1','18 มม. (1/2 นิ้ว) ชั้น 7');
assert.equal(pipeOption('s7-1','250 × 200 มม.').price,24710);
assert.equal(pipeOption('t32-0','50 มม. ชั้น PN 5').unit,'เมตร');
assert.equal(pipeOption('t33-0','16 มม. ชั้น PN 20').price,13);
assert.equal(pipeOption('t3-0','225 มม. (9 นิ้ว) ชั้น 7'),undefined);
assert.equal(plainPipe.price,44.5);
assert.equal(socketPipe.price,45.5);
assert.equal(pipeOption('t4-0','18 มม.').price,3.48);
assert.equal(pipeOption('s4-0','18 มม. (1/2 นิ้ว) ชั้น 5'),undefined);
assert.match(searchUI('SCG ท่อ PVC น้ำดื่ม','ทั้งหมด').html,/PIPE-s4-0/);
assert.match(searchUI('ท่อน้ำไทย','ทั้งหมด').html,/PIPE-t3-1/);
assert.equal(new Set(catalogue.map(p=>p.group||p.id)).size,175+pipeGroups.length);
assert.equal(new Set(catalogue.map(p=>p.id)).size,catalogue.length);
assert(catalogue.every(p=>p.price>0&&p.img));
assert.equal(catalogue.filter(p=>p.kg===null).length,453+pipeProducts.length);
for(const [id,price,kg] of [
  ['8450010040251',200,25],
  ['8450010050250',690,25],
  ['8450010110251',170,25],
  ['8450010160256',240,25],
  ['8450010100252',720,25],
  ['8450010030252',3500,25],
  ['8450010060259',240,10],
  ['8450010090256',220,25],
  ['8450010070258',1200,25]
]){
  const p=catalogue.find(item=>item.id===id);
  assert.deepEqual([p.price,p.kg,p.unit,p.img],[price,kg,'กระสอบ','farm-'+id],id);
}
for(const [id,price,kg,unit] of [
  ['8450010250100',260,10,'กระสอบ'],
  ['8450010310255',230,25,'กระสอบ'],
  ['8450010440204',140,20,'กระสอบ'],
  ['8450010460103',500,10,'ถุง'],
  ['8450010450104',650,10,'ถุง'],
  ['8450010390103',330,10,'กระสอบ'],
  ['8450010380258',280,25,'กระสอบ'],
  ['8450010340252',140,25,'กระสอบ'],
  ['8450010220257',90,25,'กระสอบ'],
  ['8450010470256',330,25,'กระสอบ']
]){
  const p=catalogue.find(item=>item.id===id);
  assert.deepEqual([p.price,p.kg,p.unit,p.img],[price,kg,unit,'pond-'+id],id);
}
const lotus=catalogue.filter(p=>p.cat==='ปุ๋ยช้างชูดอกบัว');
assert.deepEqual(lotus.map(p=>[p.id,p.price]),[
  ['8450020190502',945],
  ['8450020200508',735],
  ['8450020210507',920],
  ['8450020220506',965],
  ['8450020230505',985],
  ['8450020240504',995],
  ['8450020250503',1095],
  ['8450020260502',1105],
  ['8450020270501',1195],
  ['8450020390506',1065],
  ['8450070040505',450]
]);
for(const p of lotus) assert.deepEqual([p.kg,p.unit,p.img],[50,'กระสอบ','lotus-'+p.id]);
// Pulley prices matched by diameter and bore in the store's price list.
for(const [id,price] of [
  ['SH-50003440836',390],
  ['SH-55603439608',460],
  ['SH-43827411742',185],
  ['SH-54653424674',160],
  ['SH-43877416869',230],
  ['SH-54053434705',370],
  ['SH-56553440315',300],
  ['SH-45553460539',260],
  ['SH-51753441125',680],
  ['SH-56853445280',335],
  ['SH-49303466003',500]
]){
  const p=catalogue.find(item=>item.id===id);
  assert.deepEqual([p.price,p.unit],[price,'อัน'],id);
}
const belts=catalogue.filter(p=>p.cat==='สายพาน');
assert.equal(belts.length,201);
assert.ok(belts.every(p=>p.unit==='เส้น'&&p.kg===null));
for(const [prefix,count] of Object.entries({BMSB:85,BBCF:8,BTBC:6,BBCA:25,BBCB:77})){
 const sizes=belts.filter(p=>p.group==='BELT-'+prefix);
 assert.equal(sizes.length,count);
 assert.equal(new Set(sizes.map(p=>p.variant)).size,count);
 assert.ok(sizes.every(p=>p.title.includes(prefix.startsWith('BBCB')||prefix==='BBCA'?'ดอกจิก':'Mitsuboshi')));
}
for(const [id,variant,price] of [['BBCFM035','FM-30',81],['BBCFM375','FM-37.5',102],['BMSB030','B-30',81],['BBCB030','B-30',60],['BBCA051','A-51',76.5]]){
 const p=belts.find(item=>item.id===id);
 assert.deepEqual([p.variant,p.price],[variant,price]);
}
const dec2026Prices={"SH-27520182517":120,"SH-28620186989-1":145,"SH-28620186989-2":145,"SH-29570187206-1":100,"SH-29570187206-2":120,"SH-25239272292":135,"SH-26620186911-1":110,"SH-26620186911-2":130,"SH-27820191550":160,"SH-29670182755-1":160,"SH-29670182755-2":160,"SH-27620178082":115,"SH-27474936764":140,"SH-26420182692":150,"SH-27420178670-1":140,"SH-27420178670-2":150,"SH-29220178583-1":170,"SH-29323960202":100,"SH-29573955619":100,"SH-24089280219":18,"SH-29620182888":80,"SH-29909741559-2":300,"SH-29909741559-1":340,"SH-27270190888-2":310,"SH-27270190888-1":350,"SH-27470182136-2":320,"SH-27470182136-1":360,"SH-24189277129-2":350,"SH-24189277129-1":390,"SH-27820186141-2":400,"SH-27820186141-1":440,"CAT-ZIGA-1IN-8P7":450,"CAT-ZIGA-1IN-10P75":540,"CAT-ZIGA-1IN-11P8":570,"CAT-ZIGA-1IN-12P5":600,"CAT-ZIGA-1IN-14P3":680,"CAT-3A-HUB-6":75,"CAT-3A-HUB-8":85,"CAT-3A-BUSH-BLACK":15,"CAT-3A-BUSH-WHITE":18,"CAT-3A-BA-INSERT":30,"CAT-3A-BA-LOCK4":10};
for(const [id,price] of Object.entries(dec2026Prices))assert.equal(catalogue.find(p=>p.id===id)?.price,price,id);
// JAJA, December 2026. The two 80 cm stainless frames have different wire sizes.
const revisedPrices={
  '29220178583-2':185,'26670177780':750,'40112232641':130,'43512232309':170,
  '27070187358':55,'28670183075':240,'28970183044':180,'41762232127':200,
  '28580397440':150,'27430387874':150,'26670179083':800,'25739264018':1800,
  '28030388454':120,'26430401820':240,'29080389317':350,'29780491712':145,
  '28880497688':160,'28380500078':145,'28330497296':145,'25692986364':280,
  '26180501373':300,'27530488005':450,'27339346578':2180,'43910990881':3450,'41860991050':3700
};
for(const [id,price] of Object.entries(revisedPrices))assert.equal(catalogue.find(p=>p.id==='SH-'+id)?.price,price,id);
const byGroup=group=>catalogue.filter(p=>p.group===group);
const rope=byGroup('CAT-FIBER-ROPE');
assert.deepEqual(rope.map(p=>parseInt(p.variant)),[5,6,7,8,9,10,12,14,16,18,20,22,24,26]);
for(const p of [...rope,...byGroup('SH-28580397440'),...byGroup('SH-27430387874')]){
  assert.deepEqual([p.price,p.unit,p.kg],[150,'กก.',1],p.id);
}
assert.equal(catalogue.filter(p=>p.name.includes('LQS1503-38')).length,1);
assert.deepEqual(byGroup('CAT-BIRD-NET').map(p=>p.price),[17500,19500,25500]);
assert.deepEqual(byGroup('CAT-HITACHI-3HP').map(p=>[p.variant,p.price]),[['1400 RPM',5000],['1430 RPM',5500]]);
assert.deepEqual(byGroup('CAT-HASCON-FEEDER').map(p=>[p.variant,p.price]),[['220V',16900],['380V',16900]]);
assert.deepEqual(catalogue.filter(p=>p.id.startsWith('CAT-NORVAX-')).map(p=>p.price),[7000,8000,11000,15000,6900,8500,14000]);
assert.deepEqual(catalogue.filter(p=>p.group==='CAT-ZIGA-1IN').map(p=>p.kg),[8.7,10.75,11.8,12.5,14.3]);
assert(catalogue.filter(p=>p.group==='CAT-ZIGA-1IN').every(p=>p.unit==='เส้น'));
assert.equal(catalogue.find(p=>p.id==='CAT-3A-BA-LOCK4').unit,'ชุด (4 ตัว)');
const cable=catalogue.filter(p=>p.group==='SH-44462392016');
assert.deepEqual(cable.map(p=>p.price),[60,80,100,120]);
assert(cable.every(p=>p.unit==='ถุง'));
const lantern=catalogue.filter(p=>p.group==='SH-42203737579');
assert.equal(lantern.length,22);
assert.equal(new Set(lantern.map(p=>p.variant)).size,22);
assert.deepEqual([...new Set(lantern.map(p=>p.price))],[50,150]);
assert(lantern.every(p=>p.unit==='ชุด'&&!p.title.includes('ส่งฟรี')));
assert.equal(catalogue.filter(p=>p.cat==='เจดีย์และบัวบรรจุอัฐิ').length,13);
assert.equal(catalogue.filter(p=>p.cat==='ศาลพระภูมิและเจ้าที่').length,65);

for(const img of new Set(catalogue.flatMap(p=>[p.img,p.cover].filter(Boolean)))){
 const r=await request('/product'+img+'.jpg');assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/jpeg');
}

await check('/api/members',{},undefined,403);
await check('/api/line-network-check',{},undefined,403);
await check('/api/staff',outsider,undefined,403);
await check('/demo/',outsider,undefined,404);
await check('/demo/',owner,undefined,404);
const adminRedirect=await check('/admin',{},undefined,200);
assert.match(await adminRedirect.text(),/เข้าสู่ระบบจัดการร้านค้า/);
await check('/admin',owner,undefined,200);
await check('/admin',outsider,undefined,403);
await check('/api/orders',{}, {items:[{id:'8450010110251',qty:1}],delivery:'รับที่ร้าน'},403);
await check('/api/staff-save',owner,{email:'family@gmail.com',role:'family'},200);
db.prepare('UPDATE family_accounts SET google_sub=? WHERE email=?').run('family-sub','family@gmail.com');
db.prepare('INSERT INTO google_admin_sessions VALUES (?,?,?,?)').run(await hex(staffToken),'family@gmail.com','family-sub',Date.now()+3600000);
await check('/admin',staff,undefined,200);
db.prepare('INSERT INTO staff VALUES (?,?,?)').run('staff@example.test','staff','');
await check('/admin',legacyStaff,undefined,403);
await check('/api/staff-save',staff,{email:'driver@example.test',role:'driver',vehicle:'รถกระบะ 01'},403);
await check('/api/staff-save',owner,{email:'driver@example.test',role:'driver',vehicle:'รถกระบะ 01'},400);
// Legacy permission is retained in the database but has no access.
db.prepare('INSERT INTO staff VALUES (?,?,?)').run('driver@example.test','driver','รถกระบะ 01');
await check('/admin',driver,undefined,403);
// Real SMS is never sent here. Verify provider responses are mocked.
const phone='0812345678',sid='VE'+'c'.repeat(32),oldFetch=globalThis.fetch;let sent=0;
globalThis.fetch=async(url,opts)=>{
 const body=new URLSearchParams(opts.body);
 if(url.endsWith('/Verifications')){sent++;assert.equal(body.get('To'),'+66812345678');return Response.json({status:'pending',sid,to:'+66812345678'})}
 assert.equal(body.get('VerificationSid'),sid);
 return Response.json({status:body.get('Code')==='123456'?'approved':'pending',service_sid:env.TWILIO_VERIFY_SERVICE_SID,to:'+66812345678'});
};
env.OTP_SMS_ENABLED='false';await check('/api/otp/start',{}, {phone},503);assert.equal(sent,0);env.OTP_SMS_ENABLED='true';
await check('/api/otp/start',{}, {phone:'0123'},400);
const start=await check('/api/otp/start',{}, {phone},200);assert.equal(sent,1);
const otp=start.headers.getSetCookie()[0].split(';')[0];
await check('/api/otp/start',{}, {phone},429);assert.equal(sent,1);
await check('/api/otp/check',{}, {code:'123456'},400);
await check('/api/otp/check',{cookie:otp},{code:'222222'},400);
const cb=await check('/api/otp/check',{cookie:otp},{code:'123456'},200);
const session=cb.headers.getSetCookie().find(c=>c.startsWith('__Host-lamai_session')).split(';')[0];
const customer={cookie:session};
const stockId='8450010110251';
// Old stock records must be preserved exactly and inaccessible via the retired API.
db.prepare('INSERT INTO inventory(product_id,is_test,quantity,updated_at,changed_by) VALUES(?,?,?,?,?)').run(stockId,1,0,1000,'historical');
db.prepare('INSERT INTO inventory(product_id,is_test,quantity,updated_at,changed_by) VALUES(?,?,?,?,?)').run(stockId,0,99,1000,'historical');
const inventorySnapshot=()=>db.prepare('SELECT * FROM inventory ORDER BY product_id,is_test').all();
const initialInventory=inventorySnapshot();
for(const actor of [{},customer,legacyStaff,driver,outsider,owner,staff]){
  await check('/api/stock',actor,undefined,404);
  await check('/api/stock-save',actor,{id:stockId,quantity:50},404);
}
assert.deepEqual(inventorySnapshot(),initialInventory);
assert(!(await (await request('/api/products')).json()).products.some(p=>'quantity' in p));

await check('/api/otp/check',{cookie:otp},{code:'123456'},429);
assert.equal((await (await request('/api/me',customer)).json()).identity.member.status,'pending');
await check('/api/orders',customer,{items:[{id:'8450010110251',qty:1}],delivery:'รับที่ร้าน',payment_method:'เงินสด',terms_version:'2026-12-21-draft9',request_key:'11111111-1234-1234-1234-123456789012'},400);
await check('/api/profile',customer,{farm:'x',area:'x',address:'x'},400);
await check('/api/profile',customer,{farm:'ฟาร์มทดสอบ',phone:'0999999999',area:'ระโนด สงขลา',address:'ตัวอย่าง',privacy_version:'2026-12-22-draft10'},200);
const m=(await (await request('/api/members',staff)).json()).members[0];assert.equal(m.phone,phone);
await check('/api/member-review',customer,{id:m.id,status:'approved'},403);
assert.equal(m.status,'pending');
const firstContact={ship_farm:'ฟาร์มทดสอบ',ship_phone:phone,ship_area:'ระโนด สงขลา',ship_address:'ตัวอย่าง',privacy_version:'2026-12-22-draft10'};
const o=await (await check('/api/orders',customer,{...firstContact,items:[{id:'8450010110251',qty:2,price:1,discountPct:100}],delivery:'รอร้านจัดรอบรถ',payment_method:'ชำระปลายทาง',total:1,terms_version:'2026-12-21-draft9',request_key:'12345678-1234-1234-1234-123456789012'},201)).json();assert.equal(o.total,323);assert.deepEqual(inventorySnapshot(),initialInventory);
assert.equal((await (await request('/api/orders',customer)).json()).orders[0].status,'pending');
await check('/api/order-update',staff,{id:o.id,status:'assigned',vehicle:'รถกระบะ 01'},400);
await check('/api/member-review',staff,{id:m.id,status:'approved',customer_code:'TEST-1'},200);
assert.equal((await (await request("/api/orders",customer)).json()).orders[0].payment_method,"ชำระปลายทาง");
await check("/api/orders",customer,{...firstContact,items:[{id:"8450010110251",qty:1}],delivery:"รอร้านจัดรอบรถ",payment_method:"invalid",terms_version:"2026-12-21-draft9",request_key:"aaaaaaaa-1234-1234-1234-123456789012"},400);
const dup=await (await check('/api/orders',customer,{...firstContact,items:[{id:'8450010110251',qty:2}],delivery:'รอร้านจัดรอบรถ',payment_method:'ชำระปลายทาง',terms_version:'2026-12-21-draft9',request_key:'12345678-1234-1234-1234-123456789012'},200)).json();assert.equal(dup.id,o.id);
await check('/api/orders',driver,undefined,401);
await check('/api/order-update',staff,{id:o.id,status:'confirmed'},200);
await check('/api/order-update',staff,{id:o.id,status:'assigned',vehicle:'รถกระบะ 01'},400);
await check('/api/orders',driver,undefined,401);
await check('/api/staff-save',owner,{email:'other@example.test',role:'driver',vehicle:'รถกระบะ 02'},400);
await check('/api/orders',outsider,undefined,401);
await check('/api/order-update',outsider,{id:o.id,status:'delivered'},403);
await check('/api/profile',customer,{farm:'ฟาร์มแก้ไข',area:'ระโนด',address:'ที่อยู่ใหม่',privacy_version:'2026-12-22-draft10'},200);
assert.equal((await (await request('/api/me',customer)).json()).identity.member.status,'pending');
assert.equal((await (await request('/api/orders',staff)).json()).orders[0].address,'ตัวอย่าง');
await check('/api/order-update',driver,{id:o.id,status:'delivered'},403);
await check('/api/order-update',staff,{id:o.id,status:'delivered'},200);
await check('/api/order-update',customer,{id:o.id,status:'cancelled'},403);
assert.equal((await (await request('/api/orders',customer)).json()).orders[0].status,'delivered');
await check('/api/logout',customer,{},200);
assert.equal((await (await request('/api/me',customer)).json()).identity.role,'guest');

// LINE provider test uses only mocked verification, never real credentials.
env.LINE_CHANNEL_ID='2013285431';env.LINE_CHANNEL_SECRET='mock-secret';
const lineStart=await check('/auth/line/start',{},undefined,303);
const auth=new URL(lineStart.headers.get('location'));assert.equal(auth.hostname,'access.line.me');assert.equal(auth.searchParams.get('client_id'),'2013285431');
const state=auth.searchParams.get('state');
globalThis.fetch=async(url)=>Response.json(url.endsWith('/token')?{id_token:'mock'}:{aud:'2013285431',iss:'https://access.line.me',nonce:auth.searchParams.get('nonce'),sub:'mock-line-user',name:'LINE test',exp:Math.floor(Date.now()/1000)+3600});
const lineCb=await check('/auth/line/callback?state='+state+'&code=mock',{cookie:'__Host-lamai_oauth='+state},undefined,303);
assert.equal(lineCb.headers.get('location'),'/?login=ok');
const lineSession=lineCb.headers.getSetCookie().find(c=>c.startsWith('__Host-lamai_session')).split(';')[0];
const lm=(await (await request('/api/me',{cookie:lineSession})).json()).identity.member;assert.equal(lm.status,'pending');assert.equal(lm.loginMethod,'line');
const replay=await request('/auth/line/callback?state='+state+'&code=mock',{cookie:'__Host-lamai_oauth='+state});assert.equal(replay.headers.get('location'),'/?login=failed&reason=state_expired');
await check('/api/readiness',{},undefined,403);
const summary=await (await check('/api/readiness',owner,undefined,200)).json();assert.equal(summary.testOrders,1);assert.equal(summary.testMembers,2);assert.equal(summary.liveMembers,0);
await check('/privacy.html',{},undefined,200);await check('/terms.html',{},undefined,200);
env.LAMAI_LIVE_MODE='true';
assert.equal((await (await request('/api/me',{cookie:lineSession})).json()).identity.role,'guest');
assert.equal((await (await request('/api/members',owner)).json()).members.length,0);
assert.equal((await (await request('/api/orders',staff)).json()).orders.length,0);
await check('/api/order-update',staff,{id:o.id,status:'confirmed'},404);
await check('/api/member-review',staff,{id:m.id,status:'approved'},404);
const liveStart=await check('/auth/line/start',{},undefined,303);
const liveAuth=new URL(liveStart.headers.get('location')),liveState=liveAuth.searchParams.get('state');
globalThis.fetch=async(url)=>Response.json(url.endsWith('/token')?{id_token:'mock'}:{aud:'2013285431',iss:'https://access.line.me',nonce:liveAuth.searchParams.get('nonce'),sub:'mock-line-user',name:'LINE test',exp:Math.floor(Date.now()/1000)+3600});
const liveCb=await check('/auth/line/callback?state='+liveState+'&code=mock',{cookie:'__Host-lamai_oauth='+liveState},undefined,303);assert.equal(liveCb.headers.get('location'),'/?login=ok');
const liveSession=liveCb.headers.getSetCookie().find(c=>c.startsWith('__Host-lamai_session')).split(';')[0];
assert.equal((await (await request('/api/me',{cookie:liveSession})).json()).identity.member.status,'pending');
assert.equal((await (await request('/api/members',owner)).json()).members.length,1);
env.LAMAI_LIVE_MODE='false';
assert.equal((await (await request('/api/me',{cookie:liveSession})).json()).identity.role,'guest');
assert.equal((await (await request('/api/orders',staff)).json()).orders.length,1);
env.LAMAI_PUBLIC_PILOT='true';env.LAMAI_LIVE_MODE='true';
const pilotMe=(await (await request('/api/me',{})).json());assert.equal(pilotMe.liveMode,false);assert.equal(pilotMe.pilotMode,true);assert.equal(pilotMe.otpReady,false);
assert.equal((await (await request('/api/me',{cookie:lineSession})).json()).identity.role,'customer');
for(const path of ['/api/members','/api/staff','/api/readiness'])await check(path,{},undefined,403);
await check('/api/orders',{},undefined,401);
await check('/api/member-review',{}, {id:m.id,status:'approved'},403);
const rd=await check('/robots.txt',{},undefined,200);assert.match(await rd.text(),/Disallow: /);assert.equal(rd.headers.get('x-robots-tag'),'noindex, nofollow');
const pc={cookie:lineSession};
assert.equal((await (await request('/api/me',pc)).json()).identity.member.farm,'');
const pondContact={ship_farm:'บ่อแรก',ship_phone:'0800000000',privacy_version:'2026-12-22-draft10'};
const pilotMember=(await (await request('/api/members',owner)).json()).members.find(x=>x.display_name==='LINE test');
assert.equal(pilotMember.status,'pending');
const po=await (await check('/api/orders',pc,{...pondContact,items:[{id:'8450010110251',qty:1}],delivery:'รอร้านจัดรอบรถ',terms_version:'2026-12-21-draft9',request_key:'bbbbbbbb-1234-1234-1234-123456789012'},201)).json();
assert.match(po.id,/^TEST-/);assert.equal(po.isTest,true);
assert.equal((await (await request('/api/me',pc)).json()).identity.member.privacy_version,''); // no fabricated acknowledgement
assert.equal(db.prepare('SELECT is_test FROM orders WHERE id=?').get(po.id).is_test,1);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM orders WHERE is_test=0').get().n,0);
assert.equal((await (await request('/api/orders',pc)).json()).orders.length,1);
assert.equal((await (await request('/api/orders',pc)).json()).orders[0].status,'pending');
assert.equal((await (await request('/api/orders',owner)).json()).orders.find(x=>x.id===po.id).phone,'0800000000');
await check('/api/member-review',owner,{id:pilotMember.id,status:'rejected'},200);
await check('/api/orders',pc,{...pondContact,items:[{id:'8450010110251',qty:1}],delivery:'รับที่ร้าน',payment_method:'เงินสด',terms_version:'2026-12-21-draft9',request_key:'cccccccc-1234-1234-1234-123456789012'},403);
await check('/api/member-review',owner,{id:pilotMember.id,status:'pending'},200);
await check('/api/order-update',pc,{id:po.id,status:'confirmed'},403);
await check('/api/order-update',owner,{id:po.id,status:'confirmed'},200);
await check('/api/order-update',owner,{id:po.id,status:'confirmed'},200);
assert.equal((await (await request('/api/orders',pc)).json()).orders[0].status,'confirmed');
const secondOrder=await (await check('/api/orders',pc,{...pondContact,ship_farm:'บ่อสอง',ship_phone:'0890000000',ship_area:'ยะลา',ship_address:'จุดจัดส่งบ่อสอง',items:[{id:'8450010110251',qty:1}],delivery:'รอร้านจัดรอบรถ',payment_method:'เงินสด',terms_version:'2026-12-21-draft9',request_key:'dddddddd-1234-1234-1234-123456789012'},201)).json();
const customerOrders=(await (await request('/api/orders',pc)).json()).orders;
assert.equal(customerOrders.find(x=>x.id===po.id).address,'');
assert.equal(customerOrders.find(x=>x.id===po.id).area,'');
assert.equal(customerOrders.find(x=>x.id===po.id).payment_method,'');
assert.equal(customerOrders.find(x=>x.id===secondOrder.id).area,'ยะลา');
assert.equal(customerOrders.find(x=>x.id===secondOrder.id).payment_method,'เงินสด');
assert.equal(customerOrders.find(x=>x.id===secondOrder.id).address,'จุดจัดส่งบ่อสอง');
assert.equal(customerOrders.find(x=>x.id===secondOrder.id).phone,'0890000000');
assert.equal((await (await request('/api/me',pc)).json()).identity.member.farm,'');
await check('/api/orders',pc,{...pondContact,items:[{id:'8450010110251',qty:1}],delivery:'รับที่ร้าน',payment_method:'เงินสด',terms_version:'2026-12-21-draft9',request_key:'eeeeeeee-1234-1234-1234-123456789012'},400);
await check('/api/orders',pc,{...pondContact,ship_phone:'',items:[{id:'8450010110251',qty:1}],delivery:'รอร้านจัดรอบรถ',payment_method:'เงินสด',terms_version:'2026-12-21-draft9',request_key:'ffffffff-1234-1234-1234-123456789012'},400);
// New checkout: no provider login, no phone ownership lookup, private browser history.
const anonStart=await check('/api/guest-session',{}, {},200);
const anonCookie=anonStart.headers.getSetCookie()[0].split(';')[0];
assert.match(anonStart.headers.get('set-cookie'),/HttpOnly/);
assert.match(anonStart.headers.get('set-cookie'),/Secure/);
const anon={cookie:anonCookie};
assert.equal((await (await request('/api/me',anon)).json()).identity.member.loginMethod,'guest');
const guestOrderBody={ship_farm:'ฟาร์มไม่ล็อกอิน',ship_phone:'0800000000',items:[{id:'8450010110251',qty:1}],privacy_version:'2026-12-22-draft10',terms_version:'2026-12-21-draft9',request_key:'11111111-aaaa-bbbb-cccc-123456789012'};
const guestOrder=await (await check('/api/orders',anon,guestOrderBody,201)).json();
assert.match(guestOrder.id,/^TEST-/);
assert.equal((await (await check('/api/orders',anon,guestOrderBody,200)).json()).id,guestOrder.id);
assert.deepEqual((await (await request('/api/orders',anon)).json()).orders.map(o=>o.id),[guestOrder.id]);
assert(!(await (await request('/api/orders',pc)).json()).orders.some(o=>o.id===guestOrder.id));
const anonTwo={cookie:(await check('/api/guest-session',{}, {},200)).headers.getSetCookie()[0].split(';')[0]};
assert.equal((await (await request('/api/orders',anonTwo)).json()).orders.length,0);
const twoOrder=await (await check('/api/orders',anonTwo,{...guestOrderBody,request_key:'22222222-aaaa-bbbb-cccc-123456789012'},201)).json();
assert.notEqual(twoOrder.id,guestOrder.id);
assert.deepEqual((await (await request('/api/orders',anonTwo)).json()).orders.map(o=>o.id),[twoOrder.id]);
assert.deepEqual((await (await request('/api/orders',anon)).json()).orders.map(o=>o.id),[guestOrder.id]);
assert((await (await request('/api/orders',owner)).json()).orders.some(o=>o.id===guestOrder.id&&o.phone==='0800000000'));
await check('/api/order-update',anon,{id:guestOrder.id,status:'confirmed'},403);
await check('/api/order-update',owner,{id:guestOrder.id,status:'confirmed'},200);
assert.equal((await (await request('/api/orders',anon)).json()).orders.find(o=>o.id===guestOrder.id).status,'confirmed');
// A pre-existing assigned order remains accessible to the owner and can be completed without assigning again.
db.prepare("UPDATE orders SET status='assigned',vehicle=? WHERE id=?").run('รถกระบะ 01',guestOrder.id);
await check('/api/order-update',owner,{id:guestOrder.id,status:'delivered'},200);
assert.equal(db.prepare('SELECT status,vehicle FROM orders WHERE id=?').get(guestOrder.id).status,'delivered');
assert.equal(db.prepare('SELECT status,vehicle FROM orders WHERE id=?').get(guestOrder.id).vehicle,'รถกระบะ 01');
await check('/admin',anon,undefined,200);
await check('/api/stock',anon,undefined,404);await check('/api/staff',anon,undefined,403);
await check('/api/guest-session',owner,{},403);
// Same SKU can be ordered for separate ponds without losing notes or quantities.
const splitSession={cookie:(await check('/api/guest-session',{}, {},200)).headers.getSetCookie()[0].split(';')[0]};
const splitBody={...guestOrderBody,ship_phone:'0800000012',items:[{id:'8450010110251',qty:10,note:'บ่อ 1',price:1},{id:'8450010110251',qty:5,note:'บ่อ 2'},{id:'8450010180858',qty:2}],request_key:'11111111-aaaa-bbbb-cccc-999999999999'};
const splitOrder=await (await check('/api/orders',splitSession,splitBody,201)).json();
assert.equal(splitOrder.total,2546);
for(const identity of [splitSession,owner]){
 const o=(await (await request('/api/orders',identity)).json()).orders.find(o=>o.id===splitOrder.id);
 assert.deepEqual(o.items.map(x=>[x.qty,x.note,x.price]),[[10,'บ่อ 1',170],[5,'บ่อ 2',170],[2,'',65]]);
 assert.equal(o.weight,392);
}
assert(!(await (await request('/api/orders',anon)).json()).orders.some(o=>o.id===splitOrder.id));
for(const [n,items] of [[1,[{id:'8450010110251',qty:1,note:'x'.repeat(181)}]],[2,[{id:'8450010110251',qty:1,note:[]} ]],[3,[{id:'8450010110251',qty:1000},{id:'8450010110251',qty:1}]],[4,Array.from({length:21},()=>({id:'8450010110251',qty:1}))]])await check('/api/orders',splitSession,{...splitBody,items,request_key:'11111111-aaaa-bbbb-cccc-99999999999'+n},400);
console.log('PASS: split item lines, notes for each pond, canonical prices, weight, isolation, and aggregate validation');
const importedSession={cookie:(await check('/api/guest-session',{}, {},200)).headers.getSetCookie()[0].split(';')[0]};
const importedOrder=await (await check('/api/orders',importedSession,{...guestOrderBody,ship_phone:'0800000099',items:[{id:cable[0].id,qty:2,price:1},{id:cable[3].id,qty:3,price:1,note:'บ่อ 2'},{id:'8450010110251',qty:1}],request_key:'33333333-aaaa-bbbb-cccc-999999999999'},201)).json();
assert.equal(importedOrder.total,617.5);
const importedSaved=(await (await request('/api/orders',owner)).json()).orders.find(o=>o.id===importedOrder.id);
assert.deepEqual(importedSaved.items.map(p=>[p.unit,p.price,p.qty,p.kg]),[['ถุง',60,2,null],['ถุง',120,3,null],['กระสอบ',170,1,25]]);
assert.equal(importedSaved.weight,25);
await check('/api/order-update',owner,{id:importedOrder.id,status:'confirmed'},200);
assert.deepEqual(inventorySnapshot(),initialInventory);
const pipeOrder=await (await check('/api/orders',importedSession,{...guestOrderBody,
 items:[{id:plainPipe.id,qty:1,price:1},{id:socketPipe.id,qty:1,discountPct:100}],
 request_key:'33333333-aaaa-bbbb-cccc-999999999981'},201)).json();
assert.equal(pipeOrder.total,85.5);
console.log('PASS: both pipe brands, canonical prices and 5% cart discount, images, canonical variant prices and units, unknown weights and stock-free confirmation');
const religiousSession={cookie:(await check('/api/guest-session',{}, {},200)).headers.getSetCookie()[0].split(';')[0]};
const religiousOrder=await (await check('/api/orders',religiousSession,{...guestOrderBody,ship_phone:'0800000098',items:[{id:lantern.find(p=>p.price===50).id,qty:2,price:1},{id:lantern.find(p=>p.price===150).id,qty:3,price:1}],request_key:'44444444-aaaa-bbbb-cccc-999999999999'},201)).json();
assert.equal(religiousOrder.total,522.5);
const religiousSaved=(await (await request('/api/orders',owner)).json()).orders.find(o=>o.id===religiousOrder.id);
assert.deepEqual(religiousSaved.items.map(p=>[p.unit,p.price,p.qty,p.kg]),[['ชุด',50,2,null],['ชุด',150,3,null]]);
await check('/api/order-update',owner,{id:religiousOrder.id,status:'confirmed'},200);
assert.deepEqual(inventorySnapshot(),initialInventory);
console.log('PASS: religious catalog color and pack variants, canonical prices, unknown weights, stock-free confirmation');


// Both ordering units use the server's price per kilogram, regardless of client input.
const ropes=catalogue.filter(p=>p.ropeRates);
assert.equal(ropes.length,16);
for(const p of ropes)assert.deepEqual(p.ropeRates,{m:170,roll:150});
for(const item of [
 {id:'SH-28580397440',qty:1},{id:'CAT-FIBER-ROPE-14',measure:'kg',qty:2},
 {id:'8450010110251',measure:'roll',qty:1}
])await check('/api/orders',importedSession,{...guestOrderBody,request_key:crypto.randomUUID(),items:[item]},400);
const catalogOrder=await (await check('/api/orders',importedSession,{...guestOrderBody,items:[
 {id:'SH-28580397440',measure:'roll',qty:2,price:788},{id:'CAT-FIBER-ROPE-14',measure:'m',qty:3,price:1},
 {id:'CAT-BIRD-NET-100',qty:1,price:1},{id:'SH-26180501373',qty:1,price:450}
],request_key:crypto.randomUUID()},201)).json();
assert.equal(catalogOrder.total,24510);
const storedCatalogOrder=(await (await request('/api/orders',owner)).json()).orders.find(o=>o.id===catalogOrder.id);
assert.deepEqual(storedCatalogOrder.items.map(p=>[p.unit,p.price]),[['ม้วน',150],['เมตร',170],['ผืน',25500],['อัน',300]]);
assert.equal(storedCatalogOrder.weight,0);
// Discontinued belt variants must also be rejected from stale carts.
for(const id of ['BMSA044','BMSA088','BBCHM035']){
 assert(!catalogue.some(p=>p.id===id));
 await check('/api/orders',importedSession,{...guestOrderBody,request_key:crypto.randomUUID(),items:[{id,qty:1}]},400);
}
const beltOrder=await (await check('/api/orders',importedSession,{...guestOrderBody,request_key:crypto.randomUUID(),items:[
 {id:'BBCA051',qty:3,price:1},{id:'BMSB030',qty:1,price:1}
]},201)).json();
assert.equal(beltOrder.total,294.97);
const ropeSale=await (await check('/api/orders',importedSession,{...guestOrderBody,request_key:crypto.randomUUID(),items:[
 {id:'SH-27430387874',measure:'m',qty:20,grams:500,amount:1,price:1},
 {id:'CAT-FIBER-ROPE-26',measure:'roll',qty:1,price:1}
]},201)).json();
assert.equal(ropeSale.total,0);
const confirmRope={id:ropeSale.id,status:'confirmed'};
const weigh={id:ropeSale.id,action:'weigh',grams:[800,5001],previous:[null,null]};
await check('/api/order-update',importedSession,weigh,403);
await check('/api/order-update',owner,confirmRope,400);
for(const grams of [[800],[800,0],[800,-1],[800,1.2],[800,1000001]])await check('/api/order-update',owner,{...weigh,grams},400);
const weighed=await (await check('/api/order-update',owner,weigh,200)).json();
assert.deepEqual(weighed,{total:841.84,weight:5.801});
await check('/api/order-update',owner,weigh,409);
await check('/api/order-update',owner,{...weigh,previous:weigh.grams,grams:[800,5000]},200);
await check('/api/order-update',owner,{...confirmRope,previous:weigh.grams},409);
await check('/api/order-update',owner,{...confirmRope,previous:[800,5000]},200);
await check('/api/order-update',owner,{...weigh,previous:[800,5000]},400);
const ropeHistory=(await (await request('/api/orders',importedSession)).json()).orders.find(o=>o.id===ropeSale.id);
assert.equal(ropeHistory.total,841.7);
assert.ok(ropeHistory.items.every(p=>p.discountPct===5));
// A pre-promotion order must not acquire a discount when staff reweigh it.
const legacyItems=storedCatalogOrder.items.map(({discountPct,...item})=>item);
db.prepare('UPDATE orders SET items=?,total=? WHERE id=?').run(JSON.stringify(legacyItems),25800,catalogOrder.id);
const legacyWeigh=await (await check('/api/order-update',owner,{...weigh,id:catalogOrder.id,grams:[1000,1000]},200)).json();
assert.equal(legacyWeigh.total,26120);
assert.deepEqual(ropeHistory.items.slice(0,2).map(p=>[p.qty,p.unit,p.grams,p.amount]),[[20,'เมตร',800,136],[1,'ม้วน',5000,750]]);
console.log('PASS: yellow and fiber rope rates, staff weighing, corrected totals and stale confirmation protection');

// Zero and missing stock must not block a confirmation; separate pond lines remain intact.
await check('/api/order-update',owner,{id:splitOrder.id,status:'confirmed'},200);
await check('/api/order-update',owner,{id:splitOrder.id,status:'confirmed'},200);
assert.equal(db.prepare('SELECT status,stock_state FROM orders WHERE id=?').get(splitOrder.id).status,'confirmed');
assert.equal(db.prepare('SELECT stock_state FROM orders WHERE id=?').get(splitOrder.id).stock_state,0);
assert.deepEqual(inventorySnapshot(),initialInventory);
await check('/api/order-update',owner,{id:splitOrder.id,status:'cancelled'},200);
await check('/api/order-update',owner,{id:splitOrder.id,status:'cancelled'},200);
assert.deepEqual(inventorySnapshot(),initialInventory);
// An already deducted historical order can be cancelled without refunding old inventory.
db.prepare("INSERT INTO orders(id,member_id,items,total,weight,delivery,status,created_at,is_test,stock_state) SELECT 'LEGACY-STOCK',member_id,items,total,weight,delivery,'confirmed',created_at,is_test,1 FROM orders WHERE id=?").run(twoOrder.id);
await check('/api/order-update',owner,{id:'LEGACY-STOCK',status:'cancelled'},200);
assert.equal(db.prepare("SELECT stock_state FROM orders WHERE id='LEGACY-STOCK'").get().stock_state,1);
assert.deepEqual(inventorySnapshot(),initialInventory);
await check('/api/order-update',owner,{id:secondOrder.id,status:'cancelled'},200);
const confirmations=await Promise.all([request('/api/order-update',owner,{id:twoOrder.id,status:'confirmed'}),request('/api/order-update',staff,{id:po.id,status:'confirmed'})]);
assert.deepEqual(confirmations.map(r=>r.status),[200,200]);
await check('/api/order-update',owner,{id:twoOrder.id,status:'delivered'},200);
assert.deepEqual(inventorySnapshot(),initialInventory);
assert.equal(db.prepare("SELECT COUNT(*) AS count FROM sqlite_master WHERE type='trigger' AND name IN('deduct_stock_on_confirmation','restore_stock_on_cancellation')").get().count,0);
console.log('PASS: retired stock API; confirmation without stock; cancellation and delivery do not modify inventory; historical deduction preserved; test/live stock preserved');
await check('/api/logout',anon,{},200);
await check('/api/orders',anon,undefined,401);
const pilotStart=await check('/auth/line/start',{},undefined,303);assert.match(pilotStart.headers.get('location'),/^https:\/\/access.line.me/);
env.LAMAI_PUBLIC_PILOT='false';env.LAMAI_LIVE_MODE='false';
globalThis.fetch=oldFetch;

const cors=await worker.fetch(new Request('https://jjall.co/api/staff-save',{method:'POST',headers:{...owner,origin:'https://evil.example','content-type':'application/json'},body:'{}'}),env);assert.equal(cors.status,403);
console.log('PASS: catalog, role authorization, order without member approval, blocked-member protection, phone snapshot, mandatory order confirmation, mock SMS OTP send/check, rate limit, replay prevention, immutable verified phone, canonical price, direct delivery without assignments, logout, cross-origin rejection, disabled legacy demo, LINE mocked login and replay protection, test/live segregation, notice version checks without affirmative acknowledgement, duplicate-order prevention, delivery snapshot and revoked driver access, public pilot override and TEST order persistence, direct checkout without profile, independent multiple-pond delivery snapshots and delivery-only enforcement, checkout with name and contact phone only, legacy field preservation, retired stock API and preserved inventory, guest checkout without login, private browser history, equal-contact isolation and guest logout, protected admin entry, idempotent staff confirmation and guest order confirmation');

// Google callback: cryptographic verification with a locally generated key, no live requests.
const pair=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
const jwk={...await crypto.subtle.exportKey('jwk',pair.publicKey),kid:'test',alg:'RS256'};
const b64=x=>Buffer.from(typeof x==='string'?x:JSON.stringify(x)).toString('base64url');
let testEmail='primary@gmail.com',testSub='owner-sub', verified=true,nonceOverride=null;
async function attemptGoogle(){
 const start=await check('/auth/google/start',{},undefined,303);
 const url=new URL(start.headers.get('location'));assert.equal(url.hostname,'accounts.google.com');
 const state=url.searchParams.get('state');
 globalThis.fetch=async(input,opts)=>{
  if(input.endsWith('/certs'))return Response.json({keys:[jwk]});
  assert.equal(input,'https://oauth2.googleapis.com/token');
  assert.equal(new URLSearchParams(opts.body).get('redirect_uri'),'https://jjall.co/auth/google/callback');
  const payload={iss:'https://accounts.google.com',aud:env.GOOGLE_CLIENT_ID,nonce:nonceOverride||url.searchParams.get('nonce'),email:testEmail,email_verified:verified,sub:testSub,iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600};
  const jwt=b64({alg:'RS256',kid:'test'})+'.'+b64(payload);
  const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',pair.privateKey,new TextEncoder().encode(jwt));
  return Response.json({id_token:jwt+'.'+Buffer.from(sig).toString('base64url')});
 };
 const cb=await check('/auth/google/callback?state='+state+'&code=test',{cookie:'__Host-jjall_oauth='+state},undefined,303);
 const replay=await check('/auth/google/callback?state='+state+'&code=test',{cookie:'__Host-jjall_oauth='+state},undefined,303);
 assert.equal(replay.headers.get('location'),'/admin?google=retry&reason=state_expired');
 return cb;
}
const gOwner=await attemptGoogle();assert.equal(gOwner.headers.get('location'),'/admin');
const gOwnerCookie={cookie:gOwner.headers.getSetCookie()[0].split(';')[0]};
assert.equal((await (await request('/api/me',gOwnerCookie)).json()).identity.role,'owner');
await check('/api/staff',gOwnerCookie,undefined,200);
testEmail='outsider@gmail.com';testSub='outsider-sub';
assert.equal((await attemptGoogle()).headers.get('location'),'/admin?google=denied');
testEmail='primary@gmail.com';verified=false;
assert.equal((await attemptGoogle()).headers.get('location'),'/admin?google=retry&reason=token_identity');
verified=true;nonceOverride='bad-nonce';assert.equal((await attemptGoogle()).headers.get('location'),'/admin?google=retry&reason=token_nonce');nonceOverride=null;
testEmail='family@gmail.com';testSub='family-sub';
const gFamily=await attemptGoogle();assert.equal(gFamily.headers.get('location'),'/admin');
const gFamilyCookie={cookie:gFamily.headers.getSetCookie()[0].split(';')[0]};
assert.equal((await (await request('/api/me',gFamilyCookie)).json()).identity.role,'family');
await check('/api/orders',gFamilyCookie,undefined,200);
await check('/api/stock-save',gFamilyCookie,{id:stockId,quantity:8},404);
await check('/api/staff',gFamilyCookie,undefined,403);
await check('/api/staff-save',gFamilyCookie,{email:'other@gmail.com',role:'family'},403);
assert.deepEqual(inventorySnapshot(),initialInventory);
await check('/api/staff-save',gOwnerCookie,{email:'family@gmail.com',role:'remove'},200);
await check('/api/orders',gFamilyCookie,undefined,401);
await check('/api/orders',staff,undefined,401);
await check('/api/admin-logout',gOwnerCookie,{},200);
await check('/api/orders',gOwnerCookie,undefined,401);
globalThis.fetch=oldFetch;
console.log('PASS: Google identity signature, verified Gmail, state and nonce, allowlist, role separation, revocation and logout; previous owner access preserved.');

const badState=await check('/auth/google/callback?state='+'a'.repeat(64)+'&code=test',{},undefined,303);
assert.equal(badState.headers.get('location'),'/admin?google=retry&reason=state_cookie');
const st=await check('/auth/google/start',{},undefined,303);
const state2=new URL(st.headers.get('location')).searchParams.get('state');
globalThis.fetch=async()=>Response.json({error:'invalid_client',error_description:'private'}, {status:401});
const err=await check('/auth/google/callback?state='+state2+'&code=test',{cookie:'__Host-jjall_oauth='+state2},undefined,303);
assert.equal(err.headers.get('location'),'/admin?google=retry&reason=token_invalid_client');
globalThis.fetch=oldFetch;

// LINE order alerts: owner-only pairing, authentic webhook, privacy-minimized push and retry.
env.LAMAI_PUBLIC_PILOT='true';
env.LINE_ORDER_CHANNEL_SECRET='mock-notification-secret';
env.LINE_ORDER_ACCESS_TOKEN='mock-notification-token';
await check('/api/line-order-settings',{},undefined,403);
await check('/api/line-order-pair',anon,{},403);
const pairResponse=await (await check('/api/line-order-pair',owner,{},200)).json();
const groupId='C'+'a'.repeat(32);
const event={events:[{type:'message',source:{type:'group',groupId},message:{type:'text',text:pairResponse.command}}]};
const webhook=async(data,valid)=>{
 const raw=JSON.stringify(data);
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.LINE_ORDER_CHANNEL_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const signature=Buffer.from(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(raw))).toString('base64');
 return worker.fetch(new Request('https://jjall.co/webhooks/line-orders',{method:'POST',headers:{'x-line-signature':valid?signature:'bad'},body:raw}),env);
};
assert.equal((await webhook(event,false)).status,403);
assert.equal((await (await check('/api/line-order-settings',owner,undefined,200)).json()).paired,false);
assert.equal((await webhook(event,true)).status,200);
assert.equal((await (await check('/api/line-order-settings',owner,undefined,200)).json()).paired,true);
await webhook({events:[{...event.events[0],source:{type:'group',groupId:'C'+'b'.repeat(32)}}]},true);
assert.equal(db.prepare('SELECT group_id FROM line_order_notification_settings WHERE id=1').get().group_id,groupId);
let pushes=[],failPush=false;
globalThis.fetch=async(url,options)=>{assert.equal(url,'https://api.line.me/v2/bot/message/push');assert.equal(options.headers.authorization,'Bearer mock-notification-token');const b=JSON.parse(options.body);assert.equal(b.to,groupId);pushes.push({payload:b,retry:options.headers['X-Line-Retry-Key']});return Response.json({}, {status:failPush?503:200})};
await check('/api/line-order-test',owner,{},200);
const notificationSession={cookie:(await check('/api/guest-session',{}, {},200)).headers.getSetCookie()[0].split(';')[0]};
const newOrderBody={...guestOrderBody,ship_phone:'0800000033',request_key:crypto.randomUUID()};
const sentOrder=await (await check('/api/orders',notificationSession,newOrderBody,201)).json();
const sentText=pushes.at(-1).payload.messages[0].text;
assert.match(sentText,/\[ทดลอง\]/);assert(sentText.includes(sentOrder.id));assert(!sentText.includes(newOrderBody.ship_phone));assert(!sentText.includes(newOrderBody.ship_farm));
assert.equal(db.prepare('SELECT line_notice FROM orders WHERE id=?').get(sentOrder.id).line_notice,'accepted');
const pushCount=pushes.length;
await check('/api/orders',notificationSession,newOrderBody,200);
assert.equal(pushes.length,pushCount);
failPush=true;
const failedOrder=await (await check('/api/orders',notificationSession,{...newOrderBody,request_key:crypto.randomUUID()},201)).json();
assert.equal(db.prepare('SELECT line_notice FROM orders WHERE id=?').get(failedOrder.id).line_notice,'failed');
assert.equal(pushes.at(-1).retry,pushes.at(-2).retry);
const failedKey=pushes.at(-1).retry;
failPush=false;
await check('/api/line-order-retry',notificationSession,{id:failedOrder.id},403);
await check('/api/line-order-retry',owner,{id:failedOrder.id},200);
assert.equal(pushes.at(-1).retry,failedKey);
assert.equal(db.prepare('SELECT line_notice FROM orders WHERE id=?').get(failedOrder.id).line_notice,'accepted');
await check('/api/line-order-disconnect',owner,{},200);
assert.equal((await (await check('/api/line-order-settings',owner,undefined,200)).json()).paired,false);
globalThis.fetch=oldFetch;
console.log('PASS: LINE group pairing, signature verification, replay protection, private alerts, order success even if notification fails, retry deduplication and owner controls');

{
// Web Push: authenticated subscriptions, known provider URL, encrypted payload,
// per-device test, order hook, duplicate-order protection and revocation.
const vapid=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
env.WEB_PUSH_PUBLIC_KEY=Buffer.from(await crypto.subtle.exportKey('raw',vapid.publicKey)).toString('base64url');
env.WEB_PUSH_PRIVATE_JWK=JSON.stringify(await crypto.subtle.exportKey('jwk',vapid.privateKey));
const pushToken='f'.repeat(64), pushOwner={cookie:'__Host-jjall_admin='+pushToken};
db.prepare('INSERT INTO google_admin_sessions VALUES (?,?,?,?)').run(await hex(pushToken),env.GOOGLE_OWNER_EMAIL,'owner-sub',Date.now()+3600000);
const ua=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
const uaRaw=new Uint8Array(await crypto.subtle.exportKey('raw',ua.publicKey));
const auth=crypto.getRandomValues(new Uint8Array(16));
const endpoint='https://fcm.googleapis.com/fcm/send/test';
const sub={endpoint,keys:{p256dh:Buffer.from(uaRaw).toString('base64url'),auth:Buffer.from(auth).toString('base64url')}};
await check('/api/push-settings',{},undefined,403);
await check('/api/push-subscribe',pushOwner,{...sub,endpoint:'https://example.com/private'},400);
await check('/api/push-subscribe',pushOwner,sub,200);
assert.equal((await (await check('/api/push-status',pushOwner,{endpoint},200)).json()).enabled,true);
assert.equal((await check('/admin.webmanifest',{},undefined,200)).headers.get('content-type'),'application/manifest+json');
assert.equal((await (await request('/admin.webmanifest')).json()).start_url,'/admin');
assert.equal((await check('/sw.js',{},undefined,200)).headers.get('content-type'),'text/javascript; charset=utf-8');
const decodePush=async body=>{
 const b=Buffer.from(body),salt=b.subarray(0,16),as=b.subarray(21,86);assert.equal(b.readUInt32BE(16),4096);assert.equal(b[20],65);
 const asPub=await crypto.subtle.importKey('raw',as,{name:'ECDH',namedCurve:'P-256'},false,[]);
 const shared=await crypto.subtle.deriveBits({name:'ECDH',public:asPub},ua.privateKey,256);
 const hkdf=async(ikm,salt,info,length)=>Buffer.from(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']),length));
 const ikm=await hkdf(shared,auth,Buffer.concat([Buffer.from('WebPush: info\0'),uaRaw,as]),256);
 const cek=await hkdf(ikm,salt,Buffer.from('Content-Encoding: aes128gcm\0'),128);
 const nonce=await hkdf(ikm,salt,Buffer.from('Content-Encoding: nonce\0'),96);
 const clear=Buffer.from(await crypto.subtle.decrypt({name:'AES-GCM',iv:nonce},await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['decrypt']),b.subarray(86)));assert.equal(clear.at(-1),2);return JSON.parse(clear.subarray(0,-1));
};
const received=[];
globalThis.fetch=async(url,opts)=>{
 assert.equal(url,endpoint);assert.equal(opts.headers['Content-Encoding'],'aes128gcm');
 const match=opts.headers.Authorization.match(/^vapid t=([^,]+), k=(.+)$/);assert(match);assert.equal(match[2],env.WEB_PUSH_PUBLIC_KEY);
 const [h,p,s]=match[1].split('.');assert.equal(JSON.parse(Buffer.from(p,'base64url')).aud,'https://fcm.googleapis.com');
 assert(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},vapid.publicKey,Buffer.from(s,'base64url'),Buffer.from(h+'.'+p)));
 received.push(await decodePush(opts.body));return new Response(null,{status:201});
};
await check('/api/push-test',pushOwner,{endpoint},200);
assert.equal(received.at(-1).title,'[JJALL] 25 ชิ้น');assert.equal(received.at(-1).body,'ชื่อผู้สั่ง: ฟาร์มตัวอย่าง (ทดสอบ)\nยอดเงินรวม: ฿8,450\nเบอร์โทรศัพท์: 08X-XXX-XXXX');
const pushOrder={...newOrderBody,items:[{id:'8450010110251',qty:10,note:'บ่อ 1'},{id:'8450010110251',qty:15,note:'บ่อ 2'}],request_key:crypto.randomUUID()};
const pushCreated=await (await check('/api/orders',notificationSession,pushOrder,201)).json();
assert.equal(received.at(-1).id,pushCreated.id);assert.equal(received.at(-1).title,'[JJALL] 25 กระสอบ');assert.equal(received.at(-1).body,'ชื่อผู้สั่ง: '+pushOrder.ship_farm+'\nยอดเงินรวม: ฿4,037.5\nเบอร์โทรศัพท์: '+pushOrder.ship_phone);assert(!JSON.stringify(received.at(-1)).includes('บ่อ 1'));
const before=received.length;await check('/api/orders',notificationSession,pushOrder,200);assert.equal(received.length,before);
await check('/api/admin-logout',pushOwner,{},200);
assert.equal(db.prepare('SELECT COUNT(*) AS n FROM web_push_subscriptions').get().n,0);
globalThis.fetch=oldFetch;
console.log('PASS: PWA manifests, Google-only subscription authorization, endpoint restrictions, VAPID signature, independent RFC8291 decryption, test notification, order hook, idempotency, logout revocation');
}
