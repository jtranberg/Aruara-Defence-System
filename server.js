import http from 'node:http';
import { readFileSync,statSync,createReadStream } from 'node:fs';
import { createLab } from './lab.js';
import { openStorage } from './storage.js';
import { createFrontDoor } from './front-door.js';
import { fileURLToPath } from 'node:url';
const storage=openStorage(process.env.AURORA_DATA_DIR||fileURLToPath(new URL('./.aurora-data/',import.meta.url)));
const lab=createLab(storage);
storage.save(lab.exportState());
let storageFailed=false;
const port=Number(process.env.PORT||4177);
const visitorPort=Number(process.env.VISITOR_PORT||port+1);
if(!Number.isInteger(visitorPort)||visitorPort<1||visitorPort>65535||visitorPort===port)throw new Error('Choose a distinct valid VISITOR_PORT');
const frontDoorUrl='http://127.0.0.1:'+visitorPort+'/';
function saveState(){try{storage.save(lab.exportState());}catch{storageFailed=true;throw new Error('Local journal write failed');}}

const assets={
  '/':['index.html','text/html; charset=utf-8'],
  '/style.css':['style.css','text/css; charset=utf-8'],
  '/ui.js':['ui.js','text/javascript; charset=utf-8'],
  '/visitor':['visitor.html','text/html; charset=utf-8'],
  '/visitor.js':['visitor.js','text/javascript; charset=utf-8'],
  '/denial-messages.js':['denial-messages.js','text/javascript; charset=utf-8'],
  '/favicon.png':['favicon.png','image/png'],
  '/jewel.png':['jewel.png','image/png']
};
const videoAssets=new Map([['/kung-fu.mp4','kung-fu.mp4'],['/neutralized.mp4','neutralized.mp4'],['/flawless-victory.mp4','flawless-victory.mp4']]);
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; media-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",'Referrer-Policy':'no-referrer'};
function json(res,code,body){res.writeHead(code,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body));}
function serveVideo(req,res){
      const file=new URL('./public/'+videoAssets.get(req.url),import.meta.url);
      const size=statSync(file).size;
      let start=0,end=size-1,code=200;
      const mediaHeaders={...headers,'Content-Type':'video/mp4','Accept-Ranges':'bytes'};
      if(req.headers.range){
        const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
        if(match&&(match[1]||match[2])){
          if(match[1]){start=Number(match[1]);end=match[2]?Math.min(Number(match[2]),size-1):size-1;}
          else start=Math.max(0,size-Number(match[2]));
        }
        if(!match||(!match[1]&&!match[2])||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||start>end){
          res.writeHead(416,{...mediaHeaders,'Content-Range':'bytes */'+size});return res.end();
        }
        code=206;mediaHeaders['Content-Range']='bytes '+start+'-'+end+'/'+size;
      }
      res.writeHead(code,{...mediaHeaders,'Content-Length':end-start+1});
      if(req.method==='HEAD')return res.end();
      const stream=createReadStream(file,{start,end});
      stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());
      return stream.pipe(res);
}
const server=http.createServer(async(req,res)=>{
  try{
    // Local-only training controls; reject browser requests from other origins.
    const allowed=new Set(['127.0.0.1:'+port,'localhost:'+port]);
    if(!allowed.has(req.headers.host)|| (req.headers.origin&&!allowed.has(req.headers.origin.replace(/^http:\/\//,'')))){
      return json(res,403,{error:'Local lab only'});
    }
    if(req.method==='GET'&&req.url==='/api/state')return json(res,200,{...lab.snapshot(),frontDoorUrl});
    if(['GET','HEAD'].includes(req.method)&&videoAssets.has(req.url))return serveVideo(req,res);
    if(req.method==='GET'&&assets[req.url]){
      const [file,type]=assets[req.url];res.writeHead(200,{...headers,'Content-Type':type});return res.end(readFileSync(new URL('./public/'+file,import.meta.url)));
    }
    if(req.method!=='POST'||req.url!=='/api/action')return json(res,404,{error:'Not found'});
    if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return json(res,415,{error:'JSON required'});
    let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return json(res,413,{error:'Request too large'});}
    if(storageFailed)return json(res,503,{error:'Local journal unavailable; restart after checking storage'});
    const p=JSON.parse(body);let result;
    switch(p.action){
      case 'run':result=lab.run(p.id);break;
      case 'approve': if(typeof p.approved!=='boolean')throw new Error('Decision required');result=lab.approve(p.id,p.approved);break;
      case 'wallet':result=lab.connectWallet();break;
      case 'link':result=lab.assignReceipt(p.id);break;
      case 'observe':result=lab.observe(p.id);break;
      case 'recover':result=lab.recover();break;
      case 'reset':result=lab.reset();break;
      default:throw new Error('Unknown action');
    }
    try{saveState();}catch{return json(res,503,{error:'Local journal write failed; further actions disabled until restart'});}
    return json(res,200,{...result,frontDoorUrl});
  }catch(e){return json(res,400,{error:e.message});}
});
server.listen(port,'127.0.0.1',()=>console.log('Vault practice lab: http://127.0.0.1:'+port));

const frontDoor=createFrontDoor({lab,port:visitorPort,headers,serveVideo,videoAssets,saveState,isAvailable:()=>!storageFailed});
frontDoor.on('error',error=>{console.error('Visitor front door failed: '+error.message);server.close();process.exitCode=1;});
frontDoor.listen(visitorPort,'127.0.0.1',()=>console.log('Visitor front door: '+frontDoorUrl));
