import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {randomBytes} from 'node:crypto';

async function launch(settings={}) {
  const child=spawn(process.execPath,['server.js'],{
    env:{...process.env,NODE_ENV:'development',RENDER:'false',MONGODB_URI:'',JWT_SECRET:'',PORT:'0',...settings},
    stdio:['ignore','pipe','pipe'],
  });
  let out='';
  child.stderr.on('data', b => {out+=b});
  const stop=async()=>{
    if(child.exitCode!==null || child.signalCode!==null) return;
    const exited=once(child,'exit');child.kill();await exited;
  };
  try{
    const base=await new Promise((resolve,reject)=>{
      let stdout='';
      const timer=setTimeout(()=>reject(Error('Startup timeout '+out)),12_000);
      child.stdout.on('data',b=>{
        stdout+=b.toString();
        const url=stdout.match(/http:\/\/localhost:\d+/)?.[0];
        if(url){clearTimeout(timer);resolve(url.replace('localhost','127.0.0.1'))}
      });
      child.on('error',e=>{clearTimeout(timer);reject(e)});
      child.on('exit',()=>{clearTimeout(timer);reject(Error('Startup failed: '+out))});
    });
    const req=async(path,method='GET',payload,token)=>{
      const res=await fetch(base+path,{method,
        headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
        body:payload===undefined?undefined:JSON.stringify(payload),
      });
      return {status:res.status,body:await res.json()};
    };
    return {stop,req,base};
  }catch(e){await stop();throw e}
}
const data = (app, token) => app.req('/api/data','GET',undefined,token);
const login = async (app,role,token) => {
  const response=await app.req('/api/login','POST',{role},token);
  assert.equal(response.status,200);
  return response.body.token;
};
const assignment={title:'Island algorithms',subject:'Computing',classroom:'7A',due:'2027-02-09',description:'Explain a sorting example.'};

async function walkthrough(app) {
  assert.equal((await app.req('/healthz')).status,200);
  const page=await fetch(app.base);
  assert.equal(page.status,200);
  assert.match(await page.text(),/EduVia/);
  assert.equal((await data(app)).status,401);
  const teacher=await login(app,'Teacher');
  const parent=await login(app,'Parent',teacher);
  const student=await login(app,'Student',parent);
  const principal=await login(app,'Principal',student);
  const sys=await login(app,'Super Admin',principal);
  const admin=await login(app,'Admin',sys);
  assert.equal((await data(app,sys)).body.schools.length,1);
  assert.equal((await data(app,sys)).body.grades,undefined);
  const family=(await data(app,parent)).body;
  assert.ok(family.grades.length && family.grades.every(g=>g.student==='s1'));
  assert.equal(family.students,undefined);
  assert.equal((await app.req('/api/students','POST',{name:'Demo'},parent)).status,403);
  assert.equal((await app.req('/api/assignments','POST',assignment,teacher)).status,200);
  const assignments=(await data(app,student)).body.assignments;
  const created=assignments.find(a=>a.title===assignment.title);
  assert.ok(created);
  assert.ok(assignments.every(a=>a.classroom==='7A'));
  assert.equal((await app.req('/api/submissions','POST',{assignment:created.id,response:'Compare items and swap if needed.'},student)).status,200);
  const received=(await data(app,teacher)).body.submissions;
  assert.equal(received.find(s=>s.assignment===created.id)?.student,'s1');
  assert.equal((await app.req('/api/messages','POST',{recipient:'Parent',subject:'Class update',body:'Math practice',date:'2027-02-09'},teacher)).status,200);
  assert.ok((await data(app,parent)).body.messages.some(m=>m.subject==='Class update'));
  assert.ok(!(await data(app,student)).body.messages.some(m=>m.subject==='Class update'));
  const concurrent=await Promise.all(['One','Two'].map(title=>app.req('/api/assignments','POST',{...assignment,title},teacher)));
  assert.deepEqual(concurrent.map(r=>r.status),[200,200]);
  assert.equal((await data(app,student)).body.assignments.filter(a=>['One','Two'].includes(a.title)).length,2);
  const other=await login(app,'Admin');
  assert.ok(!(await data(app,other)).body.assignments.some(a=>a.title===assignment.title));
  assert.equal((await app.req('/api/assignments','POST',{...assignment,title:'Other workspace'},other)).status,200);
  assert.equal((await app.req('/api/reset','POST',undefined,admin)).status,200);
  assert.equal((await data(app,teacher)).body.submissions.length,0);
  assert.ok((await data(app,other)).body.assignments.some(a=>a.title==='Other workspace'));
  return {other};
}

test('six roles, assignment handoff, scoped data, and isolated resets', async()=>{
  const app=await launch();
  try{await walkthrough(app)}finally{await app.stop()}
});

test('production refuses missing secrets', async()=>{
  const child=spawn(process.execPath,['server.js'],{
    env:{...process.env,NODE_ENV:'production',MONGODB_URI:'',JWT_SECRET:''},
    stdio:['ignore','ignore','pipe'],
  });
  let error='';
  child.stderr.on('data', b=>{error+=b});
  const [code]=await once(child,'close');
  assert.equal(code,1);
  assert.match(error,/MONGODB_URI and a private JWT_SECRET/);
});

test('MongoDB workflow and persistence across process restarts',
  {skip:!process.env.TEST_MONGODB_URI},async()=>{
    const settings={NODE_ENV:'production',MONGODB_URI:process.env.TEST_MONGODB_URI,JWT_SECRET:randomBytes(48).toString('hex')};
    let app=await launch(settings);
    try{
      const {other}=await walkthrough(app);
      await app.stop();
      app=await launch(settings);
      const after=await data(app,other);
      assert.equal(after.status,200);
      assert.ok(after.body.assignments.some(a=>a.title==='Other workspace'));
    }finally{await app.stop()}
  });
