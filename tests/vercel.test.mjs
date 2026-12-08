import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { handleVercelRequest } from '../server/vercel-app.js';
import handler from '../api/review.js';

const req=(path,options={})=>new Request('https://career.test'+path,options);

test('Vercel build emits a real public index with the application',async()=>{
  execFileSync(process.execPath,['scripts/build-vercel.mjs']);
  const source=await readFile('web/index.html','utf8');
  assert.equal(await readFile('public/index.html','utf8'),source);
  assert.equal(await readFile('public/document-import.mjs','utf8'),await readFile('web/document-import.mjs','utf8'));
  const config=JSON.parse(await readFile('vercel.json','utf8'));
  assert.equal(config.outputDirectory,'public');
  assert.equal(config.buildCommand,'npm run build:vercel');
  for(const route of ['jobs','review','workspace']){
    assert.equal(typeof(await import('../api/'+route+'.js')).default,'function');
  }
});

test('Vercel workspace explicitly uses browser storage and refuses server writes',async()=>{
  const r=await handleVercelRequest(req('/api/workspace'));
  assert.deepEqual(await r.json(),{state:null,storage:'browser'});
  const write=await handleVercelRequest(req('/api/workspace',{method:'PUT',body:JSON.stringify({profile:{name:'Private'}})}));
  assert.equal(write.status,405);
});

test('forged identity cannot access a server workspace',async()=>{
  const r=await handleVercelRequest(req('/api/workspace',{headers:{'oai-authenticated-user-id':'someone-else'}}));
  assert.deepEqual(await r.json(),{state:null,storage:'browser'});
  assert.equal((await handleVercelRequest(req('/api/admin'))).status,404);
});

test('Vercel rejects cross-origin requests and wrong methods',async()=>{
  assert.equal((await handleVercelRequest(req('/api/review',{method:'POST',headers:{origin:'https://other.test'},body:'{}'}))).status,403);
  assert.equal((await handleVercelRequest(req('/api/review'))).status,405);
});

test('stateless evidence review works without Sites identity',async()=>{
  const evidence='I led usability research and collaborated with engineers to design a better onboarding experience with tested outcomes.';
  const r=await handleVercelRequest(req('/api/review',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({evidence,jobs:[]})}));
  assert.equal(r.status,200);
  const result=await r.json();
  assert.equal(result.method,'keyword-evidence-check');
  assert.equal(result.jobCount,0);
  assert.equal(r.headers.get('cache-control'),'no-store');
});

test('Node bridge accepts Vercel parsed JSON bodies and sends the API response',async()=>{
  const request={method:'POST',url:'/api/review',headers:{host:'career.test','content-type':'application/json'},body:{evidence:'I led usability research and collaborated with engineers to improve onboarding activation and retention after extensive testing.',jobs:[]}};
  const response={headers:{},setHeader(k,v){this.headers[k]=v},end(body){this.body=body}};
  await handler(request,response);
  assert.equal(response.statusCode,200);
  assert.equal(JSON.parse(response.body.toString()).method,'keyword-evidence-check');
});

test('Vercel feed returns attributed results with shared cache headers',async()=>{
  const original=globalThis.fetch;
  let calls=0;
  globalThis.fetch=async()=>{
    calls++;
    return Response.json({jobs:[{id:4,title:'Senior Product Designer',company_name:'Studio',candidate_required_location:'Worldwide',job_type:'full_time',url:'https://remotive.com/jobs/4',description:'Research and outcomes',tags:['Design']}]});
  };
  try{
    const first=await handleVercelRequest(req('/api/jobs?discipline=Product%20design'));
    assert.equal(first.status,200);
    assert.ok(first.headers.get('cache-control').includes('s-maxage=21600'));
    assert.equal((await first.json()).jobs[0].source,'Remotive');
    await handleVercelRequest(req('/api/jobs?discipline=Product%20design'));
    assert.equal(calls,1);
  }finally{globalThis.fetch=original}
});
