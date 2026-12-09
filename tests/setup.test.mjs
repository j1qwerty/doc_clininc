import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
const passwords={doctor:'setup-doctor-test',assistant:'setup-assistant-test'};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function launch(dir,port,lan,vm){
 const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,CLINIC_DATA:dir,PORT:String(port),HOST:'127.0.0.1',CLINIC_LAN_HOST:'',CLINIC_VM_HOST:'',CLINIC_LAN_PORT:String(lan),CLINIC_VM_PORT:String(vm),CLINIC_ALLOW_INSECURE_DEMO:'0',CLINIC_TLS_CERT:'',CLINIC_TLS_KEY:''},stdio:'ignore'});
 for(let i=0;i<80;i++){try{if((await fetch(`http://127.0.0.1:${port}/api/setup`)).ok)return child}catch{}if(child.exitCode!==null)throw Error('Server exited');await pause(50)}child.kill();throw Error('Server startup timed out');
}
async function stop(child){if(child&&child.exitCode===null&&child.signalCode===null){const done=once(child,'exit');child.kill();await done}}
async function req(port,path,method='GET',data,cookie){const r=await fetch(`http://127.0.0.1:${port}/api/${path}`,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(method!=='GET'?{'Content-Type':'application/json'}:{})},...(method!=='GET'?{body:JSON.stringify(data||{})}:{})});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}}
test('guided setup: separate persisted listeners, explicit demo mode and connected sessions',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'clinic-setup-')),port=19220,lan=19221,vm=19222;let child;
 t.after(async()=>{await stop(child);rmSync(dir,{recursive:true,force:true})});child=await launch(dir,port,lan,vm);
 assert.equal((await req(port,'setup','POST',passwords)).status,200);
 const login=async role=>(await req(port,'login','POST',{role,password:passwords[role],device:role+' browser'})).cookie;
 let d=await login('doctor'),a=await login('assistant');assert.ok(d&&a);
 assert.equal((await req(port,'me','GET',null,d)).data.setupComplete,false);
 const config={lanHost:'127.0.0.1',vmHost:'127.0.0.1',demoAllowed:true};
 assert.equal((await req(port,'deployment/config','PUT',config,a)).status,403);
 assert.equal((await req(port,'deployment/config','PUT',{...config,lanHost:'0.0.0.0'},d)).status,400);
 assert.equal((await req(port,'deployment/config','PUT',{...config,lanHost:'8.8.8.8'},d)).status,400);
 assert.equal((await req(port,'deployment/network','PUT',{enabled:true},d)).status,400);
 assert.equal((await req(port,'deployment/config','PUT',config,d)).status,200);
 assert.equal((await req(port,'deployment/network','PUT',{enabled:true},d)).data.lan.enabled,true);
 assert.equal((await req(port,'deployment/vm','PUT',{enabled:true},d)).data.vm.enabled,true);
 assert.equal((await req(lan,'setup')).data.pairingRequired,true);assert.equal((await req(vm,'setup')).data.pairingRequired,true);
 assert.equal((await req(port,'deployment/config','PUT',{...config,demoAllowed:false},d)).status,409);
 assert.equal((await req(port,'deployment/setup','PUT',{mode:'hybrid',completed:true},d)).status,200);
 assert.equal((await req(port,'me','GET',null,d)).data.setupComplete,true);
 const sessions=(await req(port,'deployment/sessions','GET',null,d)).data;assert.equal(sessions.length,2);assert.equal((await req(port,'deployment/sessions','GET',null,a)).status,403);
 assert.equal((await req(port,'deployment/sessions','PUT',{sid:sessions.find(x=>x.role==='doctor').sid},d)).status,400);
 assert.equal((await req(port,'deployment/sessions','PUT',{sid:sessions.find(x=>x.role==='assistant').sid},d)).status,200);
 assert.equal((await req(port,'me','GET',null,a)).status,401);
 assert.equal((await req(port,'deployment/network','PUT',{enabled:false},d)).data.lan.enabled,false);
 assert.equal((await req(vm,'setup')).status,200);assert.equal((await req(port,'me','GET',null,d)).status,200);
 await stop(child);child=await launch(dir,port,lan,vm);d=await login('doctor');const state=(await req(port,'deployment/network','GET',null,d)).data;
 assert.equal(state.mode,'hybrid');assert.equal(state.setupComplete,true);assert.equal(state.demoAllowed,true);assert.equal(state.lan.host,'127.0.0.1');assert.equal(state.lan.enabled,false);assert.equal(state.vm.enabled,true);
 assert.equal((await req(port,'deployment/vm','PUT',{enabled:false},d)).status,200);
 assert.equal((await req(port,'deployment/config','PUT',{lanHost:'',vmHost:'',demoAllowed:false},d)).status,200);
});
test('legacy remote POC database is preserved and rejected rather than silently hidden',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'clinic-legacy-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const path=join(dir,'clinic.sqlite');let db=new DatabaseSync(path);db.exec("CREATE TABLE rx(id INTEGER PRIMARY KEY, body TEXT); INSERT INTO rx VALUES(1,'synthetic record')");db.close();
 const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,CLINIC_DATA:dir,PORT:'19223'},stdio:['ignore','pipe','pipe']});let output='';child.stderr.on('data',c=>output+=c);const [code]=await once(child,'exit');assert.notEqual(code,0);assert.match(output,/Earlier POC database detected/);
 db=new DatabaseSync(path);assert.equal(db.prepare('SELECT body FROM rx WHERE id=1').get().body,'synthetic record');assert.equal(db.prepare("SELECT 1 FROM sqlite_master WHERE name='users'").get(),undefined);db.close();
});
