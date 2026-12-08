import { copyFile, mkdir, rm } from 'node:fs/promises';
// Vercel deploys this static output alongside the source api/*.js functions.
await rm('public', { recursive: true, force: true });
await mkdir('public', { recursive: true });
await copyFile('web/index.html', 'public/index.html');
console.log('Built public/index.html. Vercel API functions are in api/.');
