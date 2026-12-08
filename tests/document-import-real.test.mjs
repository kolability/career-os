import test from 'node:test';
import assert from 'node:assert/strict';
import { readEvidenceFile } from '../web/document-import.mjs';

// GitHub Actions installs the pinned parser for an actual PDF extraction check.
// Local boundary tests still run when the optional smoke-test package is absent.
let pdfjs;
try { pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs'); }
catch(error) { if(process.env.CI || error.code!=='ERR_MODULE_NOT_FOUND')throw error; }

function fixturePdf(pageTexts){
  const fontId=3+pageTexts.length*2;
  const pageIds=pageTexts.map((_,i)=>3+i*2);
  const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids ['+pageIds.map(id=>id+' 0 R').join(' ')+'] /Count '+pageTexts.length+' >>'];
  for(let i=0;i<pageTexts.length;i++){
    const stream=pageTexts[i]?'BT /F1 12 Tf 72 720 Td ('+pageTexts[i]+') Tj ET':'';
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 '+fontId+' 0 R >> >> /Contents '+(pageIds[i]+1)+' 0 R >>');
    objects.push('<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream');
  }
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  let pdf='%PDF-1.4\n';
  const offsets=[0];
  objects.forEach((obj,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n'});
  const xref=Buffer.byteLength(pdf);
  pdf+='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('');
  pdf+='trailer\n<< /Size '+(objects.length+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
  return new File([Buffer.from(pdf)],'cv.pdf',{type:'application/pdf'});
}

test('real pinned PDF.js extracts a multi-page PDF',{skip:!pdfjs},async()=>{
  const result=await readEvidenceFile(fixturePdf(['Quadri Bello - Senior Product Designer','Research, design systems, and measurable outcomes']),{loadLibrary:async()=>pdfjs});
  assert.equal(result.pages,2);
  assert.match(result.text,/Quadri Bello/);
  assert.match(result.text,/measurable outcomes/);
});

test('real pinned PDF.js reports an image-only or empty PDF',{skip:!pdfjs},async()=>{
  await assert.rejects(()=>readEvidenceFile(fixturePdf(['']),{loadLibrary:async()=>pdfjs}),/may be scanned.*OCR/);
});
