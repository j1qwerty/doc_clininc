import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { search } from './search.mjs';

const dir=process.env.CLINIC_DATA || 'data';
mkdirSync(dir,{recursive:true});
const db=new DatabaseSync(join(dir,'clinic.sqlite'));
db.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS meds(id INTEGER PRIMARY KEY,name TEXT NOT NULL,strength TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1, UNIQUE(name,strength)); CREATE TABLE IF NOT EXISTS rx(id INTEGER PRIMARY KEY,version INTEGER NOT NULL,status TEXT NOT NULL,body TEXT NOT NULL,updated TEXT NOT NULL); CREATE TABLE IF NOT EXISTS history(id INTEGER NOT NULL,version INTEGER NOT NULL,event TEXT NOT NULL,body TEXT NOT NULL,at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL);");
if(!db.prepare("SELECT value FROM settings WHERE key='initialized'").get()){
 db.exec("BEGIN");
 try{
 for(const [n,s] of [['Demo Alpha','10 mg'],['Demo Beta','20 mg'],['Demo Gamma','50 mg'],['Demo Delta','5 mg']]) db.prepare('INSERT OR IGNORE INTO meds(name,strength) VALUES(?,?)').run(n,s);
 db.prepare("INSERT INTO settings VALUES('initialized','1')").run(); db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e;}
}
const passwords={doctor:process.env.CLINIC_DOCTOR_CODE||randomBytes(9).toString('hex'),assistant:process.env.CLINIC_ASSISTANT_CODE||randomBytes(9).toString('hex')};
if(passwords.doctor.length<10||passwords.assistant.length<10||passwords.doctor===passwords.assistant) throw Error('Use two different access codes of at least 10 characters.');
const sessions=new Map(), views=new Map();
const host=process.env.CLINIC_HOST||'127.0.0.1',port=Number(process.env.PORT||8080);
if(host!=='127.0.0.1'&&process.env.CLINIC_ALLOW_INSECURE_DEMO!=='1') throw Error('Network HTTP requires CLINIC_ALLOW_INSECURE_DEMO=1. Synthetic data only.');
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
const now=()=>new Date().toISOString();
const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const x=fn();db.exec('COMMIT');return x}catch(e){db.exec('ROLLBACK');throw e}};
function token(req){return /(?:^|;\s*)clinic=([a-f0-9]+)/.exec(req.headers.cookie||'')?.[1]}
function getSession(req){const t=token(req),s=sessions.get(t);if(s&&s.expires>Date.now())return s;if(t){sessions.delete(t);views.delete(t)}return null}
function same(a,b){const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y)}
async function body(req){if(!(req.headers['content-type']||'').startsWith('application/json'))fail(415,'JSON required');let s='';for await(const c of req){s+=c;if(s.length>100000)fail(413,'Request too large')}try{return JSON.parse(s)}catch{fail(400,'Invalid JSON')}}
const getRx=id=>db.prepare('SELECT * FROM rx WHERE id=?').get(id);
const unpack=r=>({...r,...JSON.parse(r.body),body:undefined});
function normalize(b){
 const patient=String(b.patient||'').trim();if(!patient||patient.length>100)fail(400,'Enter a test patient name');
 if(!Array.isArray(b.items)||!b.items.length||b.items.length>50)fail(400,'Choose 1 to 50 medicines');
 const ids=new Set();
 const items=b.items.map(i=>{const id=Number(i.id),qty=Number(i.qty),m=db.prepare('SELECT * FROM meds WHERE id=? AND active=1').get(id);if(!m||ids.has(id)||!Number.isSafeInteger(qty)||qty<1||qty>10000)fail(400,'Invalid or duplicate medicine/quantity');ids.add(id);return {id,name:m.name,strength:m.strength,qty,instructions:String(i.instructions||'').slice(0,500)}});
 return {patient,items,reason:String(b.reason||'').trim().slice(0,500)};
}
const allowed=()=>db.prepare("SELECT value FROM settings WHERE key='cataloguePermission'").get()?.value==='1';
const audit=(id,v,event,value)=>db.prepare('INSERT INTO history VALUES(?,?,?,?,?)').run(id,v,event,JSON.stringify(value),now());
const loginAttempts=new Map();
const server=http.createServer(async(req,res)=>{
 try{
 const u=new URL(req.url,'http://localhost'),p=u.pathname,m=req.method;
 if(m==='GET'&&p==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self'; script-src 'self'; frame-ancestors 'none'"});return res.end(readFileSync(new URL('./public/index.html',import.meta.url)))}
 if(m==='GET'&&['/app.js','/style.css'].includes(p)){res.writeHead(200,{'Content-Type':p.endsWith('.js')?'text/javascript':'text/css','Cache-Control':'no-store'});return res.end(readFileSync(new URL('./public'+p,import.meta.url)))}
 if(m!=='GET'&&req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)fail(403,'Origin rejected');
 if(p==='/api/login'&&m==='POST'){
 const ip=req.socket.remoteAddress,attempt=loginAttempts.get(ip)||{n:0,until:Date.now()+60000};
 if(attempt.until<Date.now()){attempt.n=0;attempt.until=Date.now()+60000}if(++attempt.n>30)fail(429,'Too many attempts');loginAttempts.set(ip,attempt);
 const b=await body(req),role=b.role;if(!Object.hasOwn(passwords,role)||!same(b.code,passwords[role]))fail(401,'Invalid access code');
 const old=token(req);if(old){sessions.delete(old);views.delete(old)}
 const t=randomBytes(32).toString('hex');sessions.set(t,{role,viewId:randomBytes(8).toString('hex'),expires:Date.now()+12*3600000});res.setHeader('Set-Cookie','clinic='+t+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200');return send(res,200,{role});
 }
 const s=getSession(req);if(!s)fail(401,'Sign in');const doctor=s.role==='doctor';
 if(p==='/api/logout'&&m==='POST'){sessions.delete(token(req));views.delete(token(req));res.setHeader('Set-Cookie','clinic=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');return send(res,200,{ok:true})}
 if(p==='/api/me'&&m==='GET')return send(res,200,{role:s.role,canCatalogue:doctor||allowed()});
 if(p==='/api/meds'&&m==='GET')return send(res,200,search(db.prepare('SELECT * FROM meds WHERE active=1 ORDER BY name').all(),u.searchParams.get('q')||''));
 if(p==='/api/meds'&&m==='POST'){if(!doctor&&!allowed())fail(403,'Permission required');const b=await body(req),name=String(b.name||'').trim(),strength=String(b.strength||'').trim();if(!name||!strength||name.length>100||strength.length>100)fail(400,'Name and strength required');try{db.prepare('INSERT INTO meds(name,strength) VALUES(?,?)').run(name,strength)}catch{fail(409,'Medicine already exists')}return send(res,201,{ok:true})}
 if(p==='/api/permission'&&m==='GET'){if(!doctor)fail(403,'Doctor only');return send(res,200,{enabled:allowed()})}
 if(p==='/api/permission'&&m==='POST'){if(!doctor)fail(403,'Doctor only');const b=await body(req);db.prepare("INSERT INTO settings VALUES('cataloguePermission',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(b.enabled===true?'1':'0');return send(res,200,{ok:true})}
 if(p==='/api/rx'&&m==='GET')return send(res,200,db.prepare('SELECT * FROM rx ORDER BY updated DESC,id DESC').all().map(unpack));
 if(p==='/api/rx'&&m==='POST'){
 if(!doctor)fail(403,'Doctor only');const b=await body(req),value=normalize(b);const result=tx(()=>{const t=now(),r=db.prepare("INSERT INTO rx(version,status,body,updated) VALUES(1,'pending',?,?)").run(JSON.stringify(value),t);const id=Number(r.lastInsertRowid);audit(id,1,'issued',value);return unpack(getRx(id))});return send(res,201,result);
 }
 const match=/^\/api\/rx\/(\d+)(?:\/(pack|history))?$/.exec(p);
 if(match){const id=Number(match[1]),action=match[2];if(!getRx(id))fail(404,'Prescription not found');
 if(m==='GET'&&action==='history')return send(res,200,db.prepare('SELECT * FROM history WHERE id=? ORDER BY rowid').all(id).map(r=>({...r,body:JSON.parse(r.body)})));
 if(m==='PUT'&&!action){if(!doctor)fail(403,'Doctor only');const b=await body(req),value=normalize(b);if(!value.reason)fail(400,'Amendment reason required');const r=tx(()=>{const old=getRx(id);if(b.version!==old.version)fail(409,'Prescription changed. Reload before editing.');const v=old.version+1;db.prepare("UPDATE rx SET version=?,status='updated',body=?,updated=? WHERE id=?").run(v,JSON.stringify(value),now(),id);audit(id,v,'amended',value);return unpack(getRx(id))});return send(res,200,r)}
 if(m==='POST'&&action==='pack'){if(doctor)fail(403,'Assistant only');const b=await body(req);const r=tx(()=>{const old=getRx(id);if(b.version!==old.version||old.status==='packed')fail(409,'Prescription changed or already packed. Review current revision.');if(b.confirmed!==true)fail(400,'Confirm review and reconciliation');db.prepare("UPDATE rx SET status='packed',updated=? WHERE id=?").run(now(),id);audit(id,old.version,'packed',JSON.parse(old.body));return unpack(getRx(id))});return send(res,200,r)}
 }
 if(p==='/api/view'&&m==='POST'){if(doctor)fail(403,'Assistant only');const b=await body(req);views.set(token(req),{device:String(b.device||'Assistant').slice(0,80),page:['queue','history','catalogue'].includes(b.page)?b.page:'queue',open:Array.isArray(b.open)?b.open.filter(Number.isSafeInteger).slice(0,100):[],visible:Array.isArray(b.visible)?b.visible.filter(Number.isSafeInteger).slice(0,100):[],at:Date.now()});return send(res,200,{ok:true})}
 if(p==='/api/view'&&m==='GET'){if(!doctor)fail(403,'Doctor only');return send(res,200,[...views.entries()].filter(([t,v])=>sessions.get(t)?.expires>Date.now()&&Date.now()-v.at<15000).map(([t,v])=>({key:sessions.get(t).viewId,...v})))}
 fail(404,'Not found');
 }catch(e){if(!res.headersSent)send(res,e.status||500,{error:e.status?e.message:'Server error'});else res.end();if(!e.status)console.error(e)}
});
server.listen(port,host,()=>{console.log('Doc Clinic POC http://'+host+':'+server.address().port);console.log('Doctor code: '+passwords.doctor);console.log('Assistant code: '+passwords.assistant);console.log('Synthetic data only. Access codes change on restart unless explicitly configured.')});
