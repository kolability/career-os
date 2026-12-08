import worker from '../worker/index.js';

const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' },
});

// Only the public job feed is cached here. Personal workspace data stays on the
// visitor's device; never substitute a shared server identity for cloud storage.
const feedCache = new Map();
const feedBucket = {
  async get(key) {
    const cached = feedCache.get(key);
    if (!cached || cached.expires <= Date.now()) {
      feedCache.delete(key);
      return null;
    }
    return { json: async () => JSON.parse(cached.value) };
  },
  async put(key, value) {
    if (!key.startsWith('cache/')) throw new Error('Only public feed data may be cached.');
    feedCache.set(key, { value, expires: Date.now() + 6 * 60 * 60 * 1000 });
  },
};

export async function handleVercelRequest(request) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin && origin !== url.origin) return json({ error: 'Origin not allowed.' }, 403);

  if (url.pathname === '/api/workspace') {
    if (request.method !== 'GET') return json({ error: 'This deployment saves workspace data on your device.' }, 405);
    return json({ state: null, storage: 'browser' });
  }

  const methods = { '/api/jobs': 'GET', '/api/review': 'POST' };
  if (!Object.hasOwn(methods, url.pathname)) return json({ error: 'Not found.' }, 404);
  if (request.method !== methods[url.pathname]) return json({ error: 'Method not allowed.' }, 405);

  // The Worker checks trusted platform identity. This adapter exposes only the
  // stateless review and public jobs endpoints, never its user-data routes.
  const headers = new Headers(request.headers);
  headers.delete('oai-authenticated-user-id');
  headers.delete('oai-authenticated-user-email');
  headers.set('oai-authenticated-user-id', 'stateless-vercel-request');
  const internalRequest = new Request(request, { headers });
  const response = await worker.fetch(internalRequest, { BUCKET: feedBucket });
  if (url.pathname === '/api/jobs' && response.ok) {
    const cachedHeaders = new Headers(response.headers);
    cachedHeaders.set('cache-control', 'public, max-age=0, s-maxage=21600, stale-while-revalidate=3600');
    return new Response(response.body, { status: response.status, headers: cachedHeaders });
  }
  return response;
}
