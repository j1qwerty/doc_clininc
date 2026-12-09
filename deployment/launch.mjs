// Manual launcher. The installed Scheduled Tasks continue to run the server and helper independently.
import {fork,spawn} from 'node:child_process';
import {platform} from 'node:os';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const env={...process.env};
let helper,ready=false,stopping=false;
const server=fork(fileURLToPath(new URL('../server.mjs',import.meta.url)),[],{cwd:root,env,stdio:['inherit','inherit','inherit','ipc']});
function finish(){if(stopping)return;stopping=true;helper?.kill();if(server.exitCode===null)server.kill()}
process.on('SIGINT',finish);process.on('SIGTERM',finish);
server.on('message',message=>{if(ready||message?.type!=='clinic-ready')return;ready=true;
 if(platform()==='win32'){
  helper=spawn(process.execPath,[fileURLToPath(new URL('./workstation-agent.mjs',import.meta.url))],{cwd:root,env:{...env,CLINIC_AGENT_URL:message.url},stdio:'inherit',windowsHide:true});
  helper.on('error',e=>console.error('Workstation helper could not start:',e.message));
  helper.on('exit',()=>{if(!stopping)console.warn('Workstation helper stopped. The clinic server is still running. Restart the launcher or run npm run workstation.')});
  if(process.env.CLINIC_NO_BROWSER!=='1'){const browser=spawn('explorer.exe',[message.url],{stdio:'ignore',windowsHide:true});browser.on('error',()=>console.log('Open '+message.url+' in your browser.'));browser.unref()}
 }
});
server.on('error',e=>{console.error('Clinic server:',e.message);finish();process.exitCode=1});
server.on('exit',(code,signal)=>{finish();process.exitCode=stopping&&signal==='SIGTERM'?0:code??1});
