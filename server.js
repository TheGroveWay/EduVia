import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,extname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {seed} from './seed.js';
const root=fileURLToPath(new URL('.',import.meta.url));
const dir=process.env.DATA_DIR||join(root,'data'), file=join(dir,'store.json');
await mkdir(dir,{recursive:true});
let db; try{db=JSON.parse(await readFile(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;db=seed();await writeFile(file,JSON.stringify(db,null,2))}
const roles=['Super Admin','Admin','Principal','Teacher','Parent','Student'];
const sessions=new Map();
const personal=['Parent','Student'];
const admin=['Admin','Principal'];
const editable={students:admin,staff:admin,classes:admin,attendance:[...admin,'Teacher'],grades:[...admin,'Teacher'],assignments:[...admin,'Teacher'],submissions:['Student'],behavior:[...admin,'Teacher'],messages:roles,events:[...admin,'Teacher'],schools:['Super Admin']};
const visible=(role,key)=>role==='Super Admin'?['schools','messages'].includes(key):key!=='schools'&&(!personal.includes(role)||!['staff','students'].includes(key));
const scoped=(role,key,rows)=>personal.includes(role)?rows.filter(r=>key==='messages'?r.recipient==='All'||r.recipient===role||r.sender===role:['attendance','grades','behavior','submissions'].includes(key)?r.student==='s1':['assignments'].includes(key)?r.classroom==='7A':true):rows;
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))};
const body=async req=>{let s='';for await(const c of req){s+=c;if(s.length>100000)throw Error('Request too large')}return JSON.parse(s||'{}')};
const persist=()=>writeFile(file,JSON.stringify(db,null,2));
const required={students:['name','grade','classroom','parent','email'],staff:['name','role','subject','email'],classes:['name','subject','teacher','room'],attendance:['student','date','status'],grades:['student','subject','assessment','score'],assignments:['title','subject','classroom','due','description'],submissions:['assignment','student','response'],behavior:['student','date','type','note'],messages:['sender','recipient','subject','body','date'],events:['title','date','type'],schools:['name','plan','status','contact']};
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://localhost'), path=u.pathname;
 if(path==='/api/login'&&req.method==='POST'){const {role}=await body(req);if(!roles.includes(role))return send(res,400,{error:'Invalid role'});const token=randomUUID();sessions.set(token,role);return send(res,200,{token,role})}
 if(path.startsWith('/api/')){const role=sessions.get(req.headers.authorization?.replace('Bearer ',''));if(!role)return send(res,401,{error:'Sign in first'});
 if(path==='/api/data'&&req.method==='GET')return send(res,200,Object.fromEntries(Object.entries(db).filter(([k])=>visible(role,k)).map(([k,v])=>[k,scoped(role,k,v)])));
 if(path==='/api/reset'&&req.method==='POST'&&role==='Admin'){db=seed();await persist();return send(res,200,{ok:true})}
 const [, ,key,id]=path.split('/');if(!editable[key]?.includes(role))return send(res,403,{error:'Not permitted'});
 if(req.method==='DELETE'&&id){const row=db[key].find(r=>r.id===id);if(!row||!scoped(role,key,[row]).length)return send(res,404,{error:'Not found'});if(key==='students'||key==='assignments'){const used=Object.values(db).some(rows=>rows.some(r=>r.student===id||r.assignment===id));if(used)return send(res,409,{error:'Remove related records first'})}db[key]=db[key].filter(r=>r.id!==id);await persist();return send(res,200,{ok:true})}
 if(['POST','PUT'].includes(req.method)){const input=await body(req);const row={};for(const k of required[key])row[k]=input[k];if(key==='messages')row.sender=role;if(key==='submissions')row.student='s1';if(required[key].some(k=>row[k]===undefined||String(row[k]).trim()===''))return send(res,400,{error:'Complete all fields'});if(key==='grades'){row.score=Number(row.score);if(!Number.isFinite(row.score)||row.score<0||row.score>100)return send(res,400,{error:'Score must be 0–100'})}if(row.student&&!db.students.some(s=>s.id===row.student))return send(res,400,{error:'Unknown student'});if(key==='submissions'&&!db.assignments.some(a=>a.id===row.assignment&&a.classroom==='7A'))return send(res,400,{error:'Unknown assignment'});if(id){const i=db[key].findIndex(r=>r.id===id);if(i<0||!scoped(role,key,[db[key][i]]).length)return send(res,404,{error:'Not found'});db[key][i]={...row,id}}else db[key].push({...row,id:randomUUID()});await persist();return send(res,200,{ok:true})}
 return send(res,405,{error:'Unsupported method'})}
 const assets={'/':'index.html','/app.js':'app.js','/style.css':'style.css'};if(!assets[path]){res.writeHead(404);return res.end('Not found')}const f=assets[path];res.writeHead(200,{'Content-Type':{'.html':'text/html','.js':'text/javascript','.css':'text/css'}[extname(f)]});res.end(await readFile(join(root,'public',f)));
 }catch(e){send(res,400,{error:e.message})}});
server.listen(Number(process.env.PORT||3000),'127.0.0.1',()=>console.log('EduVia running locally at http://localhost:'+server.address().port));
