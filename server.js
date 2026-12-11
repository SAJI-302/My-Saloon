// Saloon Token App - koi install ki zarurat nahi, sirf Node.js chahiye. Chalane ka tareeqa: node server.js
const http=require('http'),fs=require('fs'),path=require('path');
const PORT=process.env.PORT||3000,PIN=process.env.STAFF_PIN||'1234',DB=path.join(__dirname,'data.json');
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:process.env.TZ||'Asia/Karachi'});
let S={salon:'Mera Saloon',chairs:[{id:1,tok:null},{id:2,tok:null},{id:3,tok:null}],q:[],next:1,day:today()};
try{S=JSON.parse(fs.readFileSync(DB,'utf8'))}catch(e){}
const save=()=>{try{fs.writeFileSync(DB,JSON.stringify(S))}catch(e){}};
function roll(){if(S.day!==today()){S.day=today();S.q=[];S.next=1;S.chairs.forEach(c=>c.tok=null);save()}}
const SERVICES=[['Haircut',250,25],['Beard',150,15],['Facial',400,30],['Skin Polish',500,30],['Hair Treatment',4000,90]]; // naam, rate, andaza minute
const pub=()=>({services:SERVICES,salon:S.salon,chairs:S.chairs,q:S.q.map(c=>({t:c.t,n:String(c.n).split(' ')[0],sv:c.sv,at:c.at,st:c.st}))});
const clean=(s,n)=>String(s||'').replace(/[<>]/g,'').trim().slice(0,n);
const find=t=>S.q.find(c=>c.t===+t);
function body(req){return new Promise(r=>{let b='';req.on('data',d=>{b+=d;if(b.length>5000)req.destroy()});req.on('end',()=>{try{r(JSON.parse(b))}catch(e){r({})}})})}
function send(res,code,data,type){res.writeHead(code,{'Content-Type':type||'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(typeof data==='string'?data:JSON.stringify(data))}
function add(n,sv,at){if(!n||S.q.length>300)return null;const c={t:S.next++,n,sv,at,st:'wait'};S.q.push(c);save();return c}
http.createServer(async(req,res)=>{
  roll();const u=req.url.split('?')[0];
  if(req.method==='GET'){
    if(u==='/')return send(res,200,fs.readFileSync(path.join(__dirname,'index.html'), 'utf8'),'text/html; charset=utf-8');
    if(u==='/staff')return send(res,200,fs.readFileSync(path.join(__dirname,'staff.html'), 'utf8'),'text/html; charset=utf-8');
    if(u==='/api/state')return send(res,200,pub());
    return send(res,404,{error:'nahi mila'});
  }
  if(req.method==='POST'){
    const b=await body(req);
    if(u==='/api/take'){const c=add(clean(b.n,40),clean(b.sv,40),clean(b.at,5));return c?send(res,200,{t:c.t}):send(res,400,{error:'Naam likhein'})}
    if(u==='/api/staff'){
      if(b.pin!==PIN)return send(res,401,{error:'Ghalat PIN'});
      const c=find(b.t);
      if(b.op==='add')add(clean(b.n,40),clean(b.sv,40),clean(b.at,5));
      if(b.op==='assign'&&c){const ch=S.chairs.find(x=>x.id===+b.chair&&!x.tok);if(ch){ch.tok=c.t;c.st='serve'}}
      if(b.op==='done'&&c){c.st='done';S.chairs.forEach(x=>{if(x.tok===c.t)x.tok=null})}
      if(b.op==='remove'&&c){S.chairs.forEach(x=>{if(x.tok===c.t)x.tok=null});S.q=S.q.filter(x=>x!==c)}
      if(b.op==='chairs'){const n=Math.max(1,Math.min(30,+b.n||1));while(S.chairs.length<n)S.chairs.push({id:S.chairs.length+1,tok:null});while(S.chairs.length>n&&!S.chairs[S.chairs.length-1].tok)S.chairs.pop()}
      if(b.op==='rename'&&clean(b.name,40))S.salon=clean(b.name,40);
      save();return send(res,200,{full:S.q,...pub()});
    }
  }
  send(res,404,{error:'nahi mila'});
}).listen(PORT,()=>console.log('Chal raha hai: http://localhost:'+PORT+'  |  Staff: /staff  |  PIN: '+PIN));
