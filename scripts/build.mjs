import {readFile,mkdir,writeFile,copyFile,rm} from 'node:fs/promises';
const html=await readFile('web/index.html','utf8');
const worker=await readFile('worker/index.js','utf8');
const documentModule=await readFile('web/document-import.mjs','utf8');
await rm('dist',{recursive:true,force:true});
await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
await writeFile('dist/server/index.js',worker.replace("'__CAREER_OS_HTML__'",JSON.stringify(html)).replace("'__CAREER_DOCUMENTS_MODULE__'",JSON.stringify(documentModule)));
await copyFile('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Built Career OS frontend and backend.');
