// Saloon Token App v2. Chalane ka tareeqa: node server.js
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,PIN=process.env.STAFF_PIN||'1234',DB=path.join(__dirname,'data.json');
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:process.env.TZ||'Asia/Karachi'});
let S={salon:'Mera Saloon',offer:'',pay:{jc:'',ep:'',title:''},pin:'',cv:0,bg:'',bgv:0,hours:{from:'10:00',to:'22:00',slot:30},products:[['Beard Oil',1200],['Hair Serum',1800],['Shampoo',900],['Pomade',1000]],nw:0,na:0,noshow:0,services:[['Haircut',250,25],['Beard',150,15],['Facial',400,30],['Skin Polish',500,30],['Hair Treatment',4000,90]],chairs:[{id:1,name:'',tok:null},{id:2,name:'',tok:null},{id:3,name:'',tok:null}],q:[],next:1,day:today(),done:[]};
try{if(process.env.CONFIG)S=Object.assign(S,JSON.parse(process.env.CONFIG))}catch(e){}
try{S=Object.assign(S,JSON.parse(fs.readFileSync(DB,'utf8')))}catch(e){}
process.on('uncaughtException',e=>console.log('err',e&&e.message));process.on('unhandledRejection',e=>console.log('rej',e&&e.message));
const UR=process.env.UPSTASH_REDIS_REST_URL,UT=process.env.UPSTASH_REDIS_REST_TOKEN;let tm;
const remote=c=>fetch(UR,{method:'POST',headers:{Authorization:'Bearer '+UT},body:JSON.stringify(c)}).then(r=>r.json());
const save=()=>{try{fs.writeFileSync(DB,JSON.stringify(S))}catch(e){}if(UR&&UT){clearTimeout(tm);tm=setTimeout(()=>remote(['SET','saloon-state',JSON.stringify(S)]).catch(()=>{}),700)}};
function roll(){if(S.day!==today()){S.day=today();S.q=[];S.next=1;S.done=[];S.nw=0;S.na=0;S.noshow=0;S.chairs.forEach(c=>c.tok=null);save()}}
const clean=(s,n)=>String(s||'').replace(/[<>]/g,'').trim().slice(0,n);
const pub=()=>({salon:S.salon,offer:S.offer,bgv:S.bgv,services:S.services,pay:S.pay,hours:S.hours,products:S.products,nd:S.done.length,chairs:S.chairs,q:S.q.map(c=>({t:c.t,n:String(c.n).split(' ')[0],sv:c.sv,at:c.at,st:c.st,mins:c.mins,total:c.total,lab:c.lab,type:c.type,ts:c.ts,s0:c.s0}))});
const full=()=>({...pub(),full:S.q.map(({k,...c})=>c),done:S.done,noshow:S.noshow,cv:S.cv,cfg:JSON.stringify({salon:S.salon,offer:S.offer,pay:S.pay,hours:S.hours,products:S.products,services:S.services,chairs:S.chairs.map(c=>({id:c.id,name:c.name,tok:null}))})});
const find=t=>S.q.find(c=>c.t===+t);
function body(req){return new Promise(r=>{let b='';req.on('data',d=>{b+=d;if(b.length>700000)req.destroy()});req.on('end',()=>{try{r(JSON.parse(b))}catch(e){r({})}})})}
function send(res,code,data,type){res.writeHead(code,{'Content-Type':type||'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(typeof data==='string'?data:JSON.stringify(data))}
function add(n,names,at,ph,force){
  const sv=S.services.filter(x=>Array.isArray(names)&&names.includes(x[0]));
  if(!n||!sv.length||S.q.length>300)return null;
  if(at&&!force){const[h,m]=at.split(':').map(Number),a=h*60+m,[fh,fm]=S.hours.from.split(':').map(Number),[th,tm]=S.hours.to.split(':').map(Number),f=fh*60+fm;if(isNaN(a)||a<f||a>th*60+tm||(a-f)%S.hours.slot||S.q.filter(c=>c.at===at&&c.st==='wait').length>=S.chairs.length)return null}
  const ty=at?'appt':'walk',c={t:S.next++,type:ty,lab:ty==='appt'?'A'+(++S.na):'#'+(++S.nw),ts:Date.now(),n,ph:ph||'',sv:sv.map(x=>x[0]).join(' + '),at,st:'wait',total:sv.reduce((a,x)=>a+x[1],0),mins:sv.reduce((a,x)=>a+x[2],0),k:crypto.randomBytes(6).toString('hex')};
  S.q.push(c);save();return c}
const handler=async(req,res)=>{
  roll();const u=req.url.split('?')[0];
  if(req.method==='GET'){
    if(u==='/')return send(res,200,fs.readFileSync(path.join(__dirname,'index.html'),'utf8'),'text/html; charset=utf-8');
    if(u==='/staff')return send(res,200,fs.readFileSync(path.join(__dirname,'staff.html'),'utf8'),'text/html; charset=utf-8');
    if(u==='/api/state')return send(res,200,pub());
    if(u==='/bg.jpg'&&S.bg){res.writeHead(200,{'Content-Type':'image/jpeg','Cache-Control':'public,max-age=86400'});return res.end(Buffer.from(S.bg.split(',')[1],'base64'))}
    return send(res,404,{error:'nahi mila'});
  }
  if(req.method==='POST'){
    const b=await body(req);
    if(u==='/api/take'){const c=add(clean(b.n,40),b.sv,clean(b.at,5),String(b.ph||'').replace(/\D/g,'').slice(0,15));return c?send(res,200,{t:c.t,k:c.k}):send(res,400,{error:'Naam, service ya slot theek nahi (slot bhar chuka ho sakta hai)'})}
    if(u==='/api/cancel'){const c=find(b.t);if(c&&c.k===b.k&&c.st==='wait'){S.q=S.q.filter(x=>x!==c);save()}return send(res,200,{ok:1})}
    if(u==='/api/staff'){
      if(b.pin!==(S.pin||PIN))return send(res,401,{error:'Ghalat PIN'});
      const c=find(b.t),op=b.op;
      if(op==='add')add(clean(b.n,40),b.sv,clean(b.at,5),String(b.ph||'').replace(/\D/g,'').slice(0,15),true);
      if(op==='assign'&&c){const ch=S.chairs.find(x=>x.id===+b.chair&&!x.tok);if(ch){ch.tok=c.t;c.st='serve';c.s0=Date.now()}}
      if(op==='bg'){if(b.data===null){S.bg='';S.bgv=0}else if(typeof b.data==='string'&&b.data.startsWith('data:image/jpeg;base64,')&&b.data.length<600000){S.bg=b.data;S.bgv=Date.now()}}
      if(op==='addsv'&&c&&c.st==='serve'){const ad=S.services.filter(x=>Array.isArray(b.sv)&&b.sv.includes(x[0]));if(ad.length){c.sv+=' + '+ad.map(x=>x[0]).join(' + ');c.total+=ad.reduce((a,x)=>a+x[1],0);c.mins+=ad.reduce((a,x)=>a+x[2],0)}}
      if(op==='extend'&&c&&c.st==='serve')c.mins+=Math.max(1,Math.min(180,+b.m||10));
      if(op==='done'&&c){c.st='done';S.done.push({t:c.t,lab:c.lab,n:c.n,sv:c.sv,total:c.total,m:clean(b.m,10)||'Cash'});S.chairs.forEach(x=>{if(x.tok===c.t)x.tok=null})}
      if(op==='remove'&&c){S.noshow++;S.chairs.forEach(x=>{if(x.tok===c.t)x.tok=null});S.q=S.q.filter(x=>x!==c)}
      if(op==='chairs'){S.cv=Date.now();const n=Math.max(1,Math.min(30,+b.n||1));while(S.chairs.length<n)S.chairs.push({id:S.chairs.length+1,name:'',tok:null});while(S.chairs.length>n&&!S.chairs[S.chairs.length-1].tok)S.chairs.pop()}
      if(op==='settings'){
        if(clean(b.salon,40))S.salon=clean(b.salon,40);S.offer=clean(b.offer,100);if(b.hours)S.hours={from:clean(b.hours.from,5)||'10:00',to:clean(b.hours.to,5)||'22:00',slot:Math.max(10,Math.min(120,+b.hours.slot||30))};if(Array.isArray(b.products))S.products=b.products.map(x=>[clean(x[0],30),Math.max(0,+x[1]||0)]).filter(x=>x[0]).slice(0,12);S.pay={jc:clean(b.jc,20),ep:clean(b.ep,20),title:clean(b.title,40)};if(/^\d{4,8}$/.test(String(b.newpin||'')))S.pin=String(b.newpin);
        S.cv=Date.now();if(b.nch){const n=Math.max(1,Math.min(30,+b.nch));while(S.chairs.length<n)S.chairs.push({id:S.chairs.length+1,name:'',tok:null});while(S.chairs.length>n&&!S.chairs[S.chairs.length-1].tok)S.chairs.pop()}
        if(Array.isArray(b.names))S.chairs.forEach((ch,i)=>{ch.name=clean(b.names[i],20)});
        if(Array.isArray(b.list)){const l=b.list.map(x=>[clean(x[0],30),Math.max(0,+x[1]||0),Math.max(1,+x[2]||1)]).filter(x=>x[0]).slice(0,20);if(l.length)S.services=l}
      }
      save();return send(res,200,full());
    }
  }
  send(res,404,{error:'nahi mila'});
};
(async()=>{
  if(UR&&UT){try{const r=await remote(['GET','saloon-state']);if(r&&r.result)S=Object.assign(S,JSON.parse(r.result))}catch(e){console.log('db load fail')}}
  http.createServer(handler).listen(PORT,()=>console.log('Chal raha hai: port '+PORT+' | Staff: /staff | DB: '+(UR&&UT?'on':'off')));
})();
