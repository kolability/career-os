import { handleVercelRequest } from './vercel-app.js';

// Node.js request/response bridge supported by framework-free Vercel Functions.
export default async function handler(req, res) {
  try {
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value !== undefined) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
    }
    const host = headers.get('host');
    if (!host || !/^[a-zA-Z0-9.:[\]-]+$/.test(host)) {
      res.statusCode = 400;
      res.end('Invalid host.');
      return;
    }
    let body;
    if (!['GET', 'HEAD'].includes(req.method)) {
      if (req.body !== undefined) {
        body = typeof req.body === 'string' || Buffer.isBuffer(req.body)
          ? req.body : JSON.stringify(req.body);
      } else {
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          size += bytes.length;
          if (size > 2000000) {
            res.statusCode = 413;
            res.end('Request too large.');
            return;
          }
          chunks.push(bytes);
        }
        body = Buffer.concat(chunks);
      }
      if (Buffer.byteLength(body) > 2000000) {
        res.statusCode = 413;
        res.end('Request too large.');
        return;
      }
    }
    // Vercel terminates HTTPS. Never use a visitor-supplied forwarding header
    // to decide identity, authorization, or the origin for stateful requests.
    const request = new Request('https://' + host + req.url, {
      method: req.method, headers, ...(body !== undefined ? { body } : {}),
    });
    const response = await handleVercelRequest(request);
    res.statusCode = response.status;
    for (const [key, value] of response.headers) res.setHeader(key, value);
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.statusCode = 500;
    res.setHeader('content-type', 'application/json');
    res.setHeader('cache-control', 'no-store');
    res.end(JSON.stringify({ error: 'The server could not complete this request. Please try again.' }));
  }
}
