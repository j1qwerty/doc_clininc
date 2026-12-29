import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {resolve} from 'node:path';

if(!process.env.CLINIC_DATA)throw Error('Set an isolated test data directory.');
const port=Number(process.env.PORT||19080),data=resolve(process.env.CLINIC_DATA);
const worker=spawn(process.execPath,['server.mjs',data],{stdio:['pipe','pipe','inherit']});
const pending=new Map(),seats=new Map(),clients=new Set();let nextId=0;
createInterface({input:worker.stdout,crlfDelay:Infinity}).on('line',line=>{
 let message;try{message=JSON.parse(line)}catch{return}
 if(message.event){if(message.event==='change'||message.event==='view')for(const client of clients)client.write(`event: ${message.event}\ndata: {}\n\n`);return}
 const done=pending.get(message.id);if(!done)return;pending.delete(message.id);done(message);
});
worker.once('exit',code=>{for(const done of pending.values())done({status:500,body:{error:`Worker exited (${code})`}});pending.clear()});
function call(message){return new Promise(resolveReply=>{const id=++nextId;pending.set(id,resolveReply);worker.stdin.write(JSON.stringify({...message,id})+'\n')})}
const server=createServer(async(req,res)=>{
 try{
  const url=new URL(req.url,'http://127.0.0.1');if(!url.pathname.startsWith('/api/')){res.writeHead(404).end();return}
  let body={};if(!['GET','HEAD'].includes(req.method||'GET')){let buffer='';req.setEncoding('utf8');for await(const chunk of req)buffer+=chunk;body=JSON.parse(buffer||'{}')}
  const token=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('clinic='))?.slice(7)||'';
  const seat=token?seats.get(token):(url.pathname==='/api/setup'&&req.method==='POST'?'doctor':body.role);
  if(url.pathname==='/api/events'&&req.method==='GET'){
   const auth=await call({method:'GET',path:'/api/me',body:{},token,seat});
   if(auth.status!==200){res.writeHead(401,{'Content-Type':'text/plain'}).end();return}
   res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});res.write(': connected\n\nevent: change\ndata: {}\n\n');clients.add(res);
   req.on('close',()=>clients.delete(res));return;
  }
  const result=await call({method:req.method,path:url.pathname+url.search,body,token,seat});
  const headers={'Content-Type':result.contentType||'application/json; charset=utf-8','Cache-Control':'no-store'};
  if(result.token!==undefined){if(result.token)seats.set(result.token,seat);else seats.delete(token);headers['Set-Cookie']=`clinic=${result.token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${result.token?43200:0}`}
  if(result.base64!==undefined){if(result.disposition)headers['Content-Disposition']=result.disposition;res.writeHead(result.status||200,headers).end(Buffer.from(result.base64,'base64'));return}
  res.writeHead(result.status||500,headers).end(JSON.stringify(result.body??{}));
 }catch(e){res.writeHead(500,{'Content-Type':'application/json'}).end(JSON.stringify({error:e.message}))}
});
server.listen(port,'127.0.0.1',()=>console.log(`Clinic listening on http://127.0.0.1:${server.address().port}`));
function stop(){server.close();worker.kill()}
process.on('SIGTERM',stop);process.on('SIGINT',stop);
