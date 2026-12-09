import {randomBytes,timingSafeEqual,randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
export function registerWorkstations({route,doctor,assert,setting,saveSetting,audit,data,loopback,now}){
 const secretPath=join(data,'workstation.key');
 if(!existsSync(secretPath))writeFileSync(secretPath,randomBytes(32).toString('hex'),{mode:0o600,flag:'wx'});
 const secret=readFileSync(secretPath,'utf8').trim();
 const agent=req=>{const v=req.headers['x-clinic-agent']||'';assert(loopback(req)&&req.clinicChannel==='internal'&&typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)&&v.length===secret.length&&timingSafeEqual(Buffer.from(v),Buffer.from(secret)),'Local workstation helper only',403)};
 let diagnostics=null,last=0,job=null;
 const config=()=>JSON.parse(setting('workstation.config')||'{}');
 const online=()=>Date.now()-last<30000;
 const expireJob=()=>{if(job&&['queued','running'].includes(job.state)&&Date.now()-Date.parse(job.started||job.at)>120000)job={...job,state:'failed',message:'Helper operation timed out'}};
 const summary=()=>{expireJob();return {online:online(),diagnostics,config:config(),job}};
 route('GET','/api/workstation',u=>{doctor(u);return summary()});
 const hostDoctor=(u,req)=>{doctor(u);assert(req.clinicChannel==='internal'&&loopback(req),'Manage physical workstation only from the host PC',403)};
 route('PUT','/api/workstation',(u,b,req)=>{hostDoctor(u,req);expireJob();assert(online(),'Start the Windows workstation helper first',409);assert(!job||!['queued','running'].includes(job.state),'Operation in progress',409);const d=diagnostics||{};
 const fields={};for(const [key,list] of [['monitor','monitors'],['vm','vms'],['keyboard','usb'],['mouse','usb']]){const v=typeof b[key]==='string'?b[key]:'';assert(!v||(d[list]||[]).some(x=>x.id===v&& (key!=='monitor'||!x.primary)&&(key!=='vm'||x.name==='Clinic-Assistant')),`Invalid ${key}`);fields[key]=v}
 const old=config(),changed=['monitor','vm','keyboard','mouse'].some(k=>(old[k]||'')!==fields[k]);const complete=Object.values(fields).every(Boolean);assert(!fields.keyboard||fields.keyboard!==fields.mouse,'Select different USB devices');
 const validated=complete&&!changed&&b.validated===true;assert(!(b.autoStart||b.recover)||validated,'Save bindings, test physical isolation, then enable automatic operation');
 const next={...fields,validated,autoStart:validated&&b.autoStart===true,recover:validated&&b.recover===true};saveSetting('workstation.config',JSON.stringify(next));audit(u.role,'workstation.config',next);return summary()});
 route('POST','/api/workstation/command',(u,b,req)=>{hostDoctor(u,req);expireJob();assert(online(),'Windows workstation helper is offline',409);assert(['refresh','identify','configure','start','stop','restart','open'].includes(b.action),'Unsupported workstation action');assert(!job||!['queued','running'].includes(job.state),'Operation in progress',409);if(['configure','start','stop','restart'].includes(b.action))assert(config().vm,'Select the clinic VM first');job={id:randomUUID(),action:b.action,state:'queued',at:now()};audit(u.role,'workstation.command',{action:b.action,id:job.id});return job});
 route('POST','/api/workstation/agent',(_u,b,req)=>{agent(req);last=Date.now();if(b.diagnostics&&typeof b.diagnostics==='object')diagnostics=b.diagnostics;if(b.result&&job?.id===b.result.id&&job.state==='running'){job={...job,state:b.result.ok===true?'completed':'failed',message:String(b.result.message||'').slice(0,500),finished:now()};audit('system','workstation.result',{id:job.id,state:job.state})}if(job&&job.state==='running'&&Date.now()-Date.parse(job.started)>120000)job={...job,state:'failed',message:'Helper operation timed out'};if(job?.state==='queued'){job={...job,state:'running',started:now()};return {config:config(),command:{id:job.id,action:job.action}}}return {config:config(),command:null}},false);
}
