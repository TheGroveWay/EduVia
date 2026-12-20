import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {randomUUID, randomBytes} from 'node:crypto';
import jwt from 'jsonwebtoken';
import {seed} from './seed.js';
import {openStore} from './store.js';

try { process.loadEnvFile(); } catch (err) { if (err.code !== 'ENOENT') throw err; }

const uri = process.env.MONGODB_URI?.trim();
const configuredSecret = process.env.JWT_SECRET?.trim();
const deployed = process.env.NODE_ENV === 'production' || process.env.RENDER === 'true';
if ((deployed && (!uri || !configuredSecret)) ||
    ((uri || configuredSecret) && (!uri || !configuredSecret || Buffer.byteLength(configuredSecret) < 32)) ||
    (configuredSecret && configuredSecret.startsWith('replace-with-'))) {
  console.error('Set MONGODB_URI and a private JWT_SECRET of at least 32 bytes together.');
  process.exit(1);
}
const secret = configuredSecret || randomBytes(32);
const issuer = 'eduvia-demo', audience = 'eduvia-demo-browser';
const durationMs = 8 * 60 * 60 * 1000;
let store;
try {
  store = await openStore(uri);
} catch {
  // URI and credentials should never appear in deployment logs.
  console.error('Could not initialize MongoDB. Check the URI, eduvia_demo database permissions, and Atlas network access.');
  process.exit(1);
}

const roles = ['Super Admin', 'Admin', 'Principal', 'Teacher', 'Parent', 'Student'];
const personal = ['Parent', 'Student'];
const admin = ['Admin', 'Principal'];
const editable = {
  students: admin, staff: admin, classes: admin, attendance: [...admin, 'Teacher'],
  grades: [...admin, 'Teacher'], assignments: [...admin, 'Teacher'], submissions: ['Student'],
  behavior: [...admin, 'Teacher'], messages: roles, events: [...admin, 'Teacher'], schools: ['Super Admin'],
};
const required = {
  students: ['name','grade','classroom','parent','email'], staff: ['name','role','subject','email'],
  classes: ['name','subject','teacher','room'], attendance: ['student','date','status'],
  grades: ['student','subject','assessment','score'], assignments: ['title','subject','classroom','due','description'],
  submissions: ['assignment','student','response'], behavior: ['student','date','type','note'],
  messages: ['sender','recipient','subject','body','date'], events: ['title','date','type'],
  schools: ['name','plan','status','contact'],
};
const visible = (role, key) => role === 'Super Admin' ? ['schools','messages'].includes(key) :
  key !== 'schools' && (!personal.includes(role) || !['staff','students'].includes(key));
const scoped = (role, key, rows) => rows.filter(row => {
  if (key === 'messages') return row.recipient === 'All' || row.recipient === role || row.sender === role;
  if (!personal.includes(role)) return true;
  if (['attendance','grades','behavior','submissions'].includes(key)) return row.student === 's1';
  if (key === 'assignments') return row.classroom === '7A';
  return true;
});
const result = (status, data) => ({status, data});
const problem = (status, error) => result(status, {error});
const headers = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};
function send(res, {status, data}) {
  res.writeHead(status, {...headers,'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
class BadRequest extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
async function body(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    // Drain the request so the HTTP connection can carry a clean 413 response.
    if (size <= 16000) chunks.push(chunk);
  }
  if (size > 16000) throw new BadRequest('Request is too large', 413);
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error();
    return value;
  } catch { throw new BadRequest('Expected a JSON object'); }
}
function claims(req) {
  const auth = req.headers.authorization;
  if (typeof auth !== 'string' || !auth.startsWith('Bearer ')) return null;
  try {
    const value = jwt.verify(auth.slice(7), secret, {algorithms:['HS256'], issuer, audience});
    return typeof value.sub === 'string' && roles.includes(value.role) ? value : null;
  } catch { return null; }
}

const gates = new Map();
let globalGate = {since: 0, count: 0};
function allowNewWorkspace(req) {
  const now = Date.now(), cutoff = now - 60_000;
  for (const [ip, value] of gates) if (value.since <= cutoff) gates.delete(ip);
  const key = req.socket.remoteAddress || 'unknown';
  // The global budget still applies behind Render's proxy; avoid trusting client-supplied headers.
  if (globalGate.since <= cutoff) globalGate = {since: now, count: 0};
  const gate = gates.get(key) || {since: now, count: 0};
  if (globalGate.count >= 24 || gate.count >= 12) return false;
  globalGate.count++;
  gate.count++;
  gates.set(key, gate);
  return true;
}

function change(db, role, method, key, id, input) {
  if (method === 'DELETE') {
    const row = db[key].find(record => record.id === id);
    if (!row || !scoped(role,key,[row]).length) return problem(404, 'Record not found');
    if ((key === 'students' || key === 'assignments') && Object.values(db).some(
      rows => rows.some(r => r.student === id || r.assignment === id))) {
      return problem(409, 'Remove related records first');
    }
    db[key] = db[key].filter(r => r.id !== id);
    return result(200, {ok:true});
  }

  const row = {};
  for (const field of required[key]) {
    let value = input[field];
    if (key === 'messages' && field === 'sender') value = role;
    if (key === 'submissions' && field === 'student') value = 's1';
    if ((typeof value !== 'string' && !(field === 'score' && typeof value === 'number')) ||
        !String(value).trim() || String(value).length > 1500)
      return problem(400, 'Complete all fields using up to 1,500 characters each');
    row[field] = typeof value === 'string' ? value.trim() : value;
  }
  if (key === 'grades') {
    row.score = Number(row.score);
    if (!Number.isFinite(row.score) || row.score < 0 || row.score > 100)
      return problem(400, 'Score must be 0–100');
  }
  if (key === 'messages' && !['All', ...roles].includes(row.recipient)) return problem(400, 'Unknown recipient');
  if (row.student && !db.students.some(s => s.id === row.student)) return problem(400, 'Unknown student');
  if (key === 'submissions' && !db.assignments.some(a => a.id === row.assignment && a.classroom === '7A'))
    return problem(400, 'Unknown assignment');
  if (id) {
    const i = db[key].findIndex(r => r.id === id);
    if (i < 0 || !scoped(role,key,[db[key][i]]).length) return problem(404, 'Record not found');
    if (key === 'messages' && db[key][i].sender !== role) return problem(403, 'Only the sender can edit this message');
    db[key][i] = {...row,id};
  } else {
    if (db[key].length >= 100) return problem(409, 'This demo table is full. Remove a record first.');
    db[key].push({...row,id:randomUUID()});
  }
  return result(200, {ok:true});
}

const assets = {};
for (const [url, name, type] of [
  ['/', 'index.html', 'text/html'], ['/app.js', 'app.js', 'text/javascript'], ['/style.css', 'style.css', 'text/css'],
]) assets[url] = {bytes: await readFile(new URL('public/'+name, import.meta.url)), type};

const server = http.createServer({requestTimeout: 15_000, headersTimeout: 10_000}, async (req,res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const method = req.method;
    if (path === '/healthz' && method === 'GET') {
      try { await store.ready(); } catch { return send(res,problem(503,'Database unavailable')); }
      return send(res,result(200,{status:'ok'}));
    }
    if (path === '/api/login' && method === 'POST') {
      const {role} = await body(req);
      if (!roles.includes(role)) return send(res,problem(400,'Invalid role'));
      const previous = claims(req);
      let entry = previous ? await store.get(previous.sub) : null;
      if (!entry) {
        if (!allowNewWorkspace(req)) return send(res,problem(429,'Too many new demos. Try again in a minute.'));
        entry = {_id:randomUUID(), data:seed(), rev:0, expiresAt:new Date(Date.now()+durationMs)};
        if (!await store.insert(entry)) return send(res,problem(503,'All local demo workspaces are in use.'));
      }
      const token = jwt.sign({role,exp: Math.floor(entry.expiresAt.getTime()/1000)}, secret, {
        algorithm:'HS256', issuer, audience, subject:entry._id,
      });
      return send(res,result(200,{token,role}));
    }

    if (path.startsWith('/api/')) {
      const session = claims(req);
      if (!session) return send(res,problem(401,'Sign in to the demo first'));
      const {role,sub} = session;
      let entry = await store.get(sub);
      if (!entry) return send(res,problem(401,'This demo has expired. Start a fresh demo.'));
      if (path === '/api/data' && method === 'GET') {
        return send(res,result(200,Object.fromEntries(Object.entries(entry.data).filter(
          ([key]) => visible(role,key)).map(([key,rows]) => [key,scoped(role,key,rows)]))));
      }

      const reset = path === '/api/reset' && method === 'POST';
      const match = /^\/api\/([a-z]+)(?:\/([a-zA-Z0-9-]+))?$/.exec(path);
      const [, key, id] = match || [];
      if (reset ? role !== 'Admin' : !editable[key]?.includes(role)) return send(res,problem(403,'Not permitted'));
      if (!reset && !(method === 'POST' && !id || ['PUT','DELETE'].includes(method) && id))
        return send(res,problem(405,'Unsupported method'));
      const input = !reset && method !== 'DELETE' ? await body(req) : {};
      for (let attempt=0; attempt < 4; attempt++) {
        const data = reset ? seed() : entry.data;
        if (!reset && key === 'messages' && method === 'DELETE' &&
            data.messages.some(r => r.id === id && r.sender !== role && scoped(role,key,[r]).length))
          return send(res,problem(403,'Only the sender can delete this message'));
        const response = reset ? result(200,{ok:true}) : change(data,role,method,key,id,input);
        if (response.status !== 200 || await store.save(entry,data)) return send(res,response);
        entry = await store.get(sub);
        if (!entry) return send(res,problem(401,'This demo has expired. Start a fresh demo.'));
      }
      return send(res,problem(409,'The workspace changed. Try saving again.'));
    }

    const asset = Object.hasOwn(assets, path) ? assets[path] : null;
    if (!asset || !['GET','HEAD'].includes(method)) return send(res,problem(404,'Not found'));
    res.writeHead(200,{...headers,'Content-Type':asset.type+'; charset=utf-8','Cache-Control':'no-cache'});
    res.end(method === 'HEAD' ? undefined : asset.bytes);
  } catch (err) {
    if (err instanceof BadRequest) return send(res,problem(err.status,err.message));
    console.error('EduVia could not complete a request.');
    if (!res.headersSent) send(res,problem(503,'EduVia is temporarily unavailable. Please try again.'));
    else res.end();
  }
});
server.listen(Number(process.env.PORT || 3000), deployed ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('EduVia listening at http://localhost:'+server.address().port+' ('+(uri?'MongoDB':'in-memory demo')+')');
});
function shutdown() {
  server.close(async () => {
    try { await store.close(); } finally { process.exit(0); }
  });
}
process.once('SIGTERM',shutdown);
process.once('SIGINT',shutdown);
