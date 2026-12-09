import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { search } from '../search.mjs';

test('fuzzy matching only suggests catalogue entries',()=>{
 const rows=[{name:'Demo Alpha'},{name:'Demo Beta'},{name:'Demo Gamma'}];
 assert.equal(search(rows,'alpa')[0].name,'Demo Alpha');
 assert.equal(search(rows,'gam')[0].name,'Demo Gamma');
 assert.equal(search(rows,'zzzz').length,0);
});
test('local API: permissions, packing, amendments, preview and persisted history',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'clinic-poc-'));
 let child,base;
 const stop=async()=>{if(child&&child.exitCode===null&&child.signalCode===null){const done=once(child,'exit');child.kill();await done}};
 t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true})});
 async function start(){
 child=spawn(process.execPath,['server.mjs'],{env:{...process.env,CLINIC_DATA:dir,PORT:'0',CLINIC_HOST:'127.0.0.1',CLINIC_DOCTOR_CODE:'doctor-test-code',CLINIC_ASSISTANT_CODE:'assistant-test-code'},stdio:['ignore','pipe','pipe']});
 base=await new Promise((resolve,reject)=>{let output='';const timeout=setTimeout(()=>reject(Error('Server start timeout: '+output)),10000);child.stdout.on('data',d=>{output+=d;const match=/http:\/\/127\.0\.0\.1:\d+/.exec(output);if(match){clearTimeout(timeout);resolve(match[0])}});child.stderr.on('data',d=>output+=d);child.once('exit',c=>{clearTimeout(timeout);reject(Error('Server exited '+c+': '+output))})});
 }
 async function request(path,method='GET',data,cookie){const r=await fetch(base+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(data===undefined?{}:{'Content-Type':'application/json'})},...(data===undefined?{}:{body:JSON.stringify(data)})});return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]}}
 const login=async role=>(await request('/api/login','POST',{role,code:role+'-test-code'})).cookie;
 await start();
 assert.equal((await fetch(base+'/')).status,200);
 assert.equal((await fetch(base+'/app.js')).status,200);
 assert.equal((await request('/api/rx')).status,401);
 let d=await login('doctor'),a=await login('assistant');assert.ok(d&&a);
 assert.equal((await request('/api/meds','POST',{name:'Test medicine',strength:'test'},a)).status,403);
 assert.equal((await request('/api/permission','POST',{enabled:true},d)).status,200);
 assert.equal((await request('/api/meds','POST',{name:'Test medicine',strength:'test'},a)).status,201);
 assert.equal((await request('/api/permission','POST',{enabled:false},d)).status,200);
 assert.equal((await request('/api/meds','POST',{name:'Other',strength:'test'},a)).status,403);
 const meds=(await request('/api/meds?q=alpa','GET',undefined,d)).body;assert.equal(meds[0].name,'Demo Alpha');
 const value={patient:'Synthetic patient',items:[{id:meds[0].id,qty:2,instructions:'test only'}]};
 assert.equal((await request('/api/rx','POST',value,a)).status,403);
 const first=await request('/api/rx','POST',value,d);assert.equal(first.status,201);
 const id=first.body.id;
 assert.equal((await request('/api/rx/'+id+'/pack','POST',{version:1,confirmed:true},a)).body.status,'packed');
 const amended=await request('/api/rx/'+id,'PUT',{...value,items:[{id:meds[0].id,qty:3}],version:1,reason:'Test revision'},d);
 assert.equal(amended.body.status,'updated');assert.equal(amended.body.version,2);
 assert.equal((await request('/api/rx/'+id+'/pack','POST',{version:1,confirmed:true},a)).status,409);
 assert.equal((await request('/api/view','POST',{page:'queue',open:[id],visible:[id]},a)).status,200);
 assert.deepEqual((await request('/api/view','GET',undefined,d)).body[0].open,[id]);
 assert.equal((await request('/api/view','GET',undefined,a)).status,403);
 assert.equal((await request('/api/rx/'+id+'/pack','POST',{version:2,confirmed:true},a)).status,200);
 assert.equal((await request('/api/rx/'+id+'/pack','POST',{version:2,confirmed:true},a)).status,409);
 assert.equal((await request('/api/rx/'+id+'/history','GET',undefined,d)).body.length,4);
 await stop();await start();d=await login('doctor');
 assert.equal((await request('/api/rx','GET',undefined,d)).body[0].version,2);
 assert.equal((await request('/api/rx/'+id+'/history','GET',undefined,d)).body[0].body.items[0].qty,2);
});
