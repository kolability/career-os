import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { readEvidenceFile, textFromItems } from '../web/document-import.mjs';

const pdfFile=(name='CV.pdf')=>new File(['%PDF-1.7\nfixture'],name,{type:'application/pdf'});
const item=(str,y=720,hasEOL=false)=>({str,transform:[1,0,0,1,50,y],hasEOL});
function reader(pages,{password=false,invalid=false}={}){
  const state={destroyed:false,cleaned:0,options:null};
  return {state,async loadLibrary(){return {getDocument(options){state.options=options;return {promise:password?Promise.reject(Object.assign(new Error('Locked'),{name:'PasswordException'})):invalid?Promise.reject(Object.assign(new Error('Broken'),{name:'InvalidPDFException'})):Promise.resolve({numPages:pages.length,async getPage(n){return {async getTextContent(){return {items:pages[n-1]}},cleanup(){state.cleaned++}}},async destroy(){state.destroyed=true}}),async destroy(){state.destroyed=true}}}}}};
}

test('text import supports existing formats and refuses oversized or empty content',async()=>{
  assert.equal((await readEvidenceFile(new File(['My CV text'],'cv.txt'))).text,'My CV text');
  assert.equal((await readEvidenceFile(new File(['# Case study'],'case.md'))).text,'# Case study');
  await assert.rejects(()=>readEvidenceFile(new File([''],'cv.txt')),/empty/);
  await assert.rejects(()=>readEvidenceFile(new File(['a'.repeat(80001)],'cv.txt')),/80,000/);
  await assert.rejects(()=>readEvidenceFile(new File(['a'.repeat(1048577)],'cv.txt')),/1 MB/);
  await assert.rejects(()=>readEvidenceFile(new File(['hello'],'cv.docx')),/PDF, TXT, or Markdown/);
});

test('multi-page PDF extraction preserves lines, reports progress, and releases resources',async()=>{
  const r=reader([[item('Quadri Bello',720,true),item('Senior Product Designer',700)],[item('Research, systems, and verified outcomes',720)]]);
  const progress=[];
  const result=await readEvidenceFile(pdfFile(),{loadLibrary:r.loadLibrary,onProgress:s=>progress.push(s)});
  assert.equal(result.pages,2);
  assert.match(result.text,/Quadri Bello\nSenior Product Designer\n\nResearch/);
  assert.equal(result.warning,'');
  assert.equal(r.state.cleaned,2);
  assert.equal(r.state.destroyed,true);
  assert.equal(r.state.options.isEvalSupported,false);
  assert.ok(progress.includes('Reading page 2 of 2…'));
});

test('PDF line grouping handles positioning and non-text markers',()=>{
  assert.equal(textFromItems([item('First',720),{type:'beginMarkedContent'},item('Second',700)]),'First \nSecond'.replace(' \n','\n'));
});

test('scanned PDFs explain OCR rather than returning an empty import',async()=>{
  const r=reader([[],[]]);
  await assert.rejects(()=>readEvidenceFile(pdfFile(),{loadLibrary:r.loadLibrary}),/may be scanned.*OCR/);
  assert.equal(r.state.destroyed,true);
});

test('mixed text and scanned pages are reported as incomplete',async()=>{
  const r=reader([[item('A complete CV with research, design systems, and measurable results')],[]]);
  const result=await readEvidenceFile(pdfFile(),{loadLibrary:r.loadLibrary});
  assert.match(result.warning,/1 page\(s\) had no readable text/);
});

test('password protected and damaged PDFs produce actionable errors',async()=>{
  const locked=reader([],{password:true});
  await assert.rejects(()=>readEvidenceFile(pdfFile(),{loadLibrary:locked.loadLibrary}),/password protected.*unlocked/);
  assert.equal(locked.state.destroyed,true);
  const invalid=reader([],{invalid:true});
  await assert.rejects(()=>readEvidenceFile(pdfFile(),{loadLibrary:invalid.loadLibrary}),/damaged or unsupported/);
  assert.equal(invalid.state.destroyed,true);
});

test('invalid PDF signatures, page limits, and file sizes are checked',async()=>{
  await assert.rejects(()=>readEvidenceFile(new File(['renamed text'],'cv.pdf')),/not a valid PDF/);
  await assert.rejects(()=>readEvidenceFile({name:'cv.pdf',size:10*1024*1024+1}),/10 MB/);
  const r=reader(Array.from({length:51},()=>[]));
  await assert.rejects(()=>readEvidenceFile(pdfFile(),{loadLibrary:r.loadLibrary}),/50 pages/);
  assert.equal(r.state.destroyed,true);
});

test('PDF text limit rejects rather than silently truncating evidence',async()=>{
  const r=reader([[item('a'.repeat(80001))]]);
  await assert.rejects(()=>readEvidenceFile(pdfFile(),{loadLibrary:r.loadLibrary}),/80,000/);
  assert.equal(r.state.destroyed,true);
});

test('slow reader loads time out without starting late extraction',async()=>{
  let release;
  let started=false;
  const loadLibrary=()=>new Promise(resolve=>{release=()=>resolve({getDocument(){started=true}})});
  await assert.rejects(()=>readEvidenceFile(pdfFile(),{loadLibrary,timeoutMs:5}),/took too long/);
  release();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(started,false);
});

test('deployment output includes the importer and PDF worker CSP permissions',async()=>{
  const build=await readFile('scripts/build-vercel.mjs','utf8');
  assert.ok(build.includes("copyFile('web/document-import.mjs', 'public/document-import.mjs')"));
  const config=JSON.parse(await readFile('vercel.json','utf8'));
  const policy=config.headers[0].headers.find(x=>x.key==='Content-Security-Policy').value;
  assert.match(policy,/worker-src 'self' blob: https:\/\/cdn.jsdelivr.net/);
  assert.ok(policy.includes('https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/'));
});
