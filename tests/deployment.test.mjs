import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('stage 2: managed LAN, single-use pairing, role binding, revoke and independent internal endpoint',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'clinic-deploy-'));const port=19105,lan=19106,vm=19107;
 const child=spawn(process.execPath,['server.mjs'],{env:{...process.env,CLINIC_DATA:dir,PORT:String(port),CLINIC_LAN_HOST:'127.0.0.1',CLINIC_LAN_PORT:String(lan),CLINIC_VM_HOST:'127.0.0.1',CLINIC_VM_PORT:String(vm),CLINIC_ALLOW_INSECURE_DEMO:'1'},stdio:'ignore'});
 t.after(async()=>{child.kill();await new Promise(r=>child.once('exit',r));rmSync(dir,{recursive:true,force:true})});
 async function req(path,method='GET',body,cookie,where=port){const r=await fetch(`http://127.0.0.1:${where}/api/${path}`,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(method==='GET'?{}:{'Content-Type':'application/json'})},...(method==='GET'?{}:{body:JSON.stringify(body||{})})});return {status:r.status,data:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}}
 for(let i=0;i<60;i++){try{await req('setup');break}catch{await new Promise(r=>setTimeout(r,100))}}
 const passwords={doctor:'doctor-test-pass',assistant:'assistant-test-pass'};await req('setup','POST',passwords);const login=(role,cookie,where)=>req('login','POST',{role,password:passwords[role]},cookie,where);
 const d=(await login('doctor')).cookie,a=(await login('assistant')).cookie;
 assert.equal((await req('deployment/network','PUT',{enabled:true},a)).status,403);
 assert.equal((await req('deployment/network','PUT',{enabled:true},d)).status,200);
 assert.equal((await req('setup','GET',null,null,lan)).data.pairingRequired,true);
 assert.equal((await login('assistant',null,lan)).status,403);
 const code=(await req('devices/code','POST',{role:'assistant'},d)).data.code;
 const pair=await req('devices/request','POST',{code,name:'Test tablet',type:'tablet'},null,lan);assert.equal(pair.status,200);
 assert.equal((await req('devices/request','POST',{code,name:'Second',type:'phone'},null,lan)).status,403);
 assert.equal((await login('assistant',pair.cookie,lan)).status,403);
 const device=(await req('devices','GET',null,d)).data[0];assert.equal(device.state,'pending');
 assert.equal((await req('devices','PUT',{id:device.id,action:'approve'},d)).status,200);
 assert.equal((await login('doctor',pair.cookie,lan)).status,403);
 const remote=await login('assistant',pair.cookie,lan);assert.equal(remote.status,200);assert.equal((await req('me','GET',null,remote.cookie,lan)).status,200);
 assert.equal((await req('me','GET',null,remote.cookie)).status,401);
 assert.equal((await req('devices','GET',null,d)).data[0].online,true);
 assert.equal((await req('devices','PUT',{id:device.id,action:'revoke'},d)).status,200);
 assert.equal((await req('me','GET',null,remote.cookie,lan)).status,401);assert.equal((await login('assistant',pair.cookie,lan)).status,403);
 assert.equal((await req('deployment/network','PUT',{enabled:false},d)).status,200);
 assert.equal((await req('deployment/network','GET',null,d)).data.lan.enabled,false);
 assert.equal((await req('me','GET',null,d)).status,200);assert.equal((await req('setup','GET',null,null,vm)).status,200);
 assert.equal((await req('backup/settings','GET',null,a)).status,403);assert.equal((await req('backup/settings','PUT',{enabled:false},d)).status,200);assert.equal((await req('backup/settings','GET',null,d)).data.enabled,false);assert.equal((await req('backup','POST',{},d)).status,200);assert.ok((await req('backup/settings','GET',null,d)).data.last);
});
