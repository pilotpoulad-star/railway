const http=require('http');
const TARGET_BASE=(process.env.TARGET_DOMAIN||'').replace(/\/$/,'');
const STRIP_HEADERS=new Set(['host','connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade','forwarded','x-forwarded-host','x-forwarded-proto','x-forwarded-port']);
const server=http.createServer(async(req,res)=>{
 if(!TARGET_BASE){res.writeHead(500);return res.end('Misconfigured: TARGET_DOMAIN is not set');}
 try{
  const headers={}; let clientIp=null;
  for(const [k,v] of Object.entries(req.headers)){
   const key=k.toLowerCase();
   if(STRIP_HEADERS.has(key)) continue;
   if(key.startsWith('x-vercel-')) continue;
   if(key==='x-real-ip'){clientIp=v;continue;}
   if(key==='x-forwarded-for'){if(!clientIp) clientIp=v;continue;}
   headers[key]=v;
  }
  if(clientIp) headers['x-forwarded-for']=clientIp;
  const upstream=await fetch(TARGET_BASE+req.url,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:req,duplex:'half',redirect:'manual'});
  res.writeHead(upstream.status,Object.fromEntries(upstream.headers.entries()));
  if(upstream.body){
   const reader=upstream.body.getReader();
   while(true){const {done,value}=await reader.read(); if(done) break; res.write(Buffer.from(value));}
  }
  res.end();
 }catch(e){res.writeHead(502);res.end('Bad Gateway: Tunnel Failed');}
});
server.listen(process.env.PORT||3000);
