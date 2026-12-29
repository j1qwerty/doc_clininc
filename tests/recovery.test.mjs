import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';

test('live events, offline amendment, permissions, backup and restart recovery', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'clinic-recovery-'));
  const port=19085, url=`http://127.0.0.1:${port}/api/`;
  let child;
  async function request(path,method='GET',data,cookie){
    const res=await fetch(url+path,{method,headers:{...(cookie?{Cookie:cookie}:{}),...(method==='GET'?{}:{'Content-Type':'application/json'})},...(method==='GET'?{}:{body:JSON.stringify(data??{})})});
    return {status:res.status,data:await res.json(),cookie:res.headers.get('set-cookie')?.split(';')[0]};
  }
  async function start(){child=spawn(process.execPath,['tests/http-adapter.mjs'],{env:{...process.env,PORT:String(port),CLINIC_DATA:dir},stdio:'ignore'});for(let i=0;i<80;i++){try{await request('setup');return}catch{await new Promise(r=>setTimeout(r,50))}}throw Error('Server failed to start')}
  async function stop(){if(child&&child.exitCode===null){child.kill();await once(child,'exit')}}
  t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true})});
  await start();
  await request('setup','POST',{doctor:'doctor-secret-test',assistant:'assistant-secret-test'});
  const login=async role=>(await request('login','POST',{role,password:`${role}-secret-test`,device:`${role} browser`})).cookie;
  let d=await login('doctor'),a=await login('assistant');
  const med=(await request('medicines','POST',{brand:'Synthetic capsule',generic:'',strength:'Example',form:'Capsule',unit:'capsule'},d)).data;
  const ac=new AbortController();
  t.after(()=>ac.abort());
  const live=await fetch(url+'events',{headers:{Cookie:a},signal:ac.signal});
  const reader=live.body.getReader();
  const readEvent=async()=>{let timer;try{return await Promise.race([reader.read(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('SSE update timed out')),3000)})])}finally{clearTimeout(timer)}};
  assert.match(Buffer.from((await readEvent()).value).toString(),/event: change/);
  const item={medicineId:med.id,dose:'Synthetic',route:'Synthetic',frequency:'Synthetic',duration:'Synthetic',quantity:1};
  let r=(await request('prescriptions','POST',{key:'recovery-test',patient:'Test visit',items:[item]},d)).data;
  assert.match(Buffer.from((await readEvent()).value).toString(),/event: change/);
  ac.abort();
  r=(await request('prescriptions','PUT',{id:r.id,version:r.version,patient:r.patient,reason:'Offline update',items:[{...r.current.items[0],quantity:2}]},d)).data;
  r=(await request('prescriptions','PUT',{id:r.id,version:r.version,patient:r.patient,reason:'Second update',items:[{...r.current.items[0],quantity:3}]},d)).data;
  assert.equal((await request('ack','POST',{id:r.id,version:2},a)).status,409);
  const latest=(await request('prescriptions','GET',undefined,a)).data[0];
  assert.equal(latest.version,3);assert.equal(latest.previous.version,1);assert.equal(latest.status,'update_pending');
  await request('permissions','PUT',{'packing.confirm':false},d);
  assert.equal((await request('ack','POST',{id:r.id,version:3},a)).status,403);
  await request('permissions','PUT',{'packing.confirm':true},d);
  await request('ack','POST',{id:r.id,version:3},a);
  await request('flag','POST',{id:r.id,version:3,reason:'Synthetic shortage'},a);
  await request('check','POST',{id:r.id,version:3,line:r.current.items[0].line,checked:true},a);
  assert.equal((await request('pack','POST',{id:r.id,version:3},a)).status,409);
  await request('resolve-flag','POST',{id:r.id,version:3,reason:'Synthetic resolution'},d);
  assert.equal((await request('pack','POST',{id:r.id,version:3},a)).data.status,'packed');
  const backup=(await request('backup','POST',{},d)).data.file;
  const restored=new DatabaseSync(join(dir,'backups',backup),{readOnly:true});
  assert.equal(restored.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
  assert.equal(restored.prepare('SELECT count(*) n FROM revisions').get().n,3);restored.close();
  await stop();await start();
  assert.equal((await request('me','GET',undefined,d)).status,401);
  d=await login('doctor');a=await login('assistant');
  const history=(await request('prescriptions?history=1','GET',undefined,a)).data;
  assert.equal(history[0].status,'packed');assert.equal(history[0].packing.length,1);assert.equal(history[0].current.items[0].quantity,3);
  assert.equal((await request('prescription-detail?id='+r.id,'GET',undefined,d)).data.revisions.length,3);
});
