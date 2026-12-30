import http from 'node:http';
import { readFileSync } from 'node:fs';
// This fixed mapping is deliberately a local simulation, not an AI or general-purpose command interface.
const requests=new Map([['catalogue','visitor-catalogue'],['certificate','scope'],['archive','decoy']]);
const assets=new Map([
 ['/',['front-door.html','text/html; charset=utf-8']],
 ['/front-door-ui.js',['front-door-ui.js','text/javascript; charset=utf-8']],
 ['/style.css',['style.css','text/css; charset=utf-8']],
 ['/jewel.png',['jewel.png','image/png']],
 ['/favicon.png',['favicon.png','image/png']],
 ['/denial-messages.js',['denial-messages.js','text/javascript; charset=utf-8']]
]);
export function handleVisitorRequest(lab,p){
 if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==2||typeof p.code!=='string'||p.code.length>64||!requests.has(p.request))throw new Error('Invalid training request');
 const scenario=p.code==='VISITOR-DEMO'?requests.get(p.request):'expired';
 const result=lab.run(scenario,'front-door');
 return result.last?.decision==='allowed'?{decision:'allowed',message:'Public exhibit catalogue available.',exhibit:'Aurora Crown Jewel'}:{decision:'denied',message:'Access denied.'};
}
export function createFrontDoor({lab,port,headers,serveVideo,videoAssets,saveState,isAvailable}){
 const origins=new Set(['http://127.0.0.1:'+port,'http://localhost:'+port]);
 const hosts=new Set(['127.0.0.1:'+port,'localhost:'+port]);
 const json=(res,status,data)=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
 return http.createServer(async(req,res)=>{
  try{
   if(!hosts.has(req.headers.host)||(req.headers.origin&&!origins.has(req.headers.origin)))return json(res,403,{error:'Forbidden'});
   if(['GET','HEAD'].includes(req.method)&&videoAssets.has(req.url))return serveVideo(req,res);
   if(req.method==='GET'&&assets.has(req.url)){
     const [file,type]=assets.get(req.url);const bytes=readFileSync(new URL('./public/'+file,import.meta.url));
     res.writeHead(200,{...headers,'Content-Type':type});return res.end(bytes);
   }
   if(req.method!=='POST'||req.url!=='/api/request')return json(res,404,{error:'Not found'});
   if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return json(res,415,{error:'JSON required'});
   if(!isAvailable())return json(res,503,{error:'Training service unavailable'});
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>1024)return json(res,413,{error:'Request too large'});chunks.push(chunk);}
   let result;
   try{result=handleVisitorRequest(lab,JSON.parse(Buffer.concat(chunks).toString('utf8')));}catch{return json(res,400,{error:'Invalid training request'});}
   try{saveState();}catch{return json(res,503,{error:'Training service unavailable'});}
   return json(res,result.decision==='denied'?403:200,result);
  }catch{return json(res,500,{error:'Training service unavailable'});}
 });
}
