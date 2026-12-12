// Saloon Token App v2. Chalane ka tareeqa: node server.js
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=process.env.PORT||3000,PIN=process.env.STAFF_PIN||'1234',DB=path.join(__dirname,'data.json');
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:process.env.TZ||'Asia/Karachi'});
let S={salon:'Mera Saloon',offer:'',pay:{jc:'',ep:'',title:''},pin:'',services:[['Haircut',250,25],['Beard',150,15],['Facial',400,30],['Skin Polish',500,30],['Hair Treatment',4000,90]],chairs:[{id:1,name:'',tok:null},{id:2,name:'',tok:null},{id:3,name:'',tok:null}],q:[],next:1,day:today(),done:[]};
try{S=Object.assign(S,JSON.parse(fs.readFileSync(DB,'utf8')))}catch(e){}
const save=()=>{try{fs.writeFileSync(DB,JSON.stringify(S))}catch(e){}};
function roll(){if(S.day!==today()){S.day=today();S.q=[];S.next=1;S.done=[];S.chairs.forEach(c=>c.tok=null);save()}}
const clean=(s,n)=>String(s||'').replace(/[<>]/g,'').trim().slice(0,n);
const pub=()=>({salon:S.salon,offer:S.offer,services:S.services,pay:S.pay,chairs:S.chairs,q:S.q.map(c=>({t:c.t,n:String(c.n).split(' ')[0],sv:c.sv,at:c.at,st:c.st,mins:c.mins,total:c.total}))});
const full=()=>({...pub(),full:S.q.map(({k,...c})=>c),done:S.done});
const find=t=>S.q.find(c=>c.t===+t);
function body(req){return new Promise(r=>{let b='';req.on('data',d=>{b+=d;if(b.length>20000)req.destroy()});req.on('end',()=>{try{r(JSON.parse(b))}catch(e){r({})}})})}
function send(res,code,data,type){res.writeHead(code,{'Content-Type':type||'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(typeof data==='string'?data:JSON.stringify(data))}
function add(n,names,at,ph){
  const sv=S.services.filter(x=>Array.isArray(names)&&names.includes(x[0]));
  if(!n||!sv.length||S.q.length>300)return null;
  const c={t:S.next++,n,ph:ph||'',sv:sv.map(x=>x[0]).join(' + '),at,st:'wait',total:sv.reduce((a,x)=>a+x[1],0),mins:sv.reduce((a,x)=>a+x[2],0),k:crypto.randomBytes(6).toString('hex')};
  S.q.push(c);save();return c}
http.createServer(async(req,res)=>{
  roll();const u=req.url.split('?')[0];
  if(req.method==='GET'){
    if(u==='/')return send(res,200,fs.readFileSync(path.join(__dirname,'index.html'),'utf8'),'text/html; charset=utf-8');
    if(u==='/staff')return send(res,200,fs.readFileSync(path.join(__dirname,'staff.html'),'utf8'),'text/html; charset=utf-8');
    if(u==='/api/state')return send(res,200,pub());
    return send(res,404,{error:'nahi mila'});
  }
  if(req.method==='POST'){
    const b=await body(req);
    if(u==='/api/take'){const c=add(clean(b.n,40),b.sv,clean(b.at,5),String(b.ph||'').replace(/\D/g,'').slice(0,15));return c?send(res,200,{t:c.t,k:c.k}):send(res,400,{error:'Naam likhein aur service chunein'})}
    if(u==='/api/cancel'){const c=find(b.t);if(c&&c.k===b.k&&c.st==='wait'){S.q=S.q.filter(x=>x!==c);save()}return send(res,200,{ok:1})}
    if(u==='/api/staff'){
      if(b.pin!==(S.pin||PIN))return send(res,401,{error:'Ghalat PIN'});
      const c=find(b.t),op=b.op;
      if(op==='add')add(clean(b.n,40),b.sv,clean(b.at,5),String(b.ph||'').replace(/\D/g,'').slice(0,15));
      if(op==='assign'&&c){const ch=S.chairs.find(x=>x.id===+b.chair&&!x.tok);if(ch){ch.tok=c.t;c.st='serve'}}
      if(op==='done'&&c){c.st='done';S.done.push({t:c.t,n:c.n,sv:c.sv,total:c.total,m:clean(b.m,10)||'Cash'});S.chairs.forEach(x=>{if(x.tok===c.t)x.tok=null})}
      if(op==='remove'&&c){S.chairs.forEach(x=>{if(x.tok===c.t)x.tok=null});S.q=S.q.filter(x=>x!==c)}
      if(op==='chairs'){const n=Math.max(1,Math.min(30,+b.n||1));while(S.chairs.length<n)S.chairs.push({id:S.chairs.length+1,name:'',tok:null});while(S.chairs.length>n&&!S.chairs[S.chairs.length-1].tok)S.chairs.pop()}
      if(op==='settings'){
        if(clean(b.salon,40))S.salon=clean(b.salon,40);S.offer=clean(b.offer,100);S.pay={jc:clean(b.jc,20),ep:clean(b.ep,20),title:clean(b.title,40)};if(/^\d{4,8}$/.test(String(b.newpin||'')))S.pin=String(b.newpin);
        if(Array.isArray(b.names))S.chairs.forEach((ch,i)=>{ch.name=clean(b.names[i],20)});
        if(Array.isArray(b.list)){const l=b.list.map(x=>[clean(x[0],30),Math.max(0,+x[1]||0),Math.max(1,+x[2]||1)]).filter(x=>x[0]).slice(0,20);if(l.length)S.services=l}
      }
      save();return send(res,200,full());
    }
  }
  send(res,404,{error:'nahi mila'});
}).listen(PORT,()=>console.log('Chal raha hai: port '+PORT+' | Staff: /staff | PIN: '+PIN));
