import { aw, DB, q, rateLimit, clientIp, fail } from './_lib/guard.js';
import { guardRequest } from './_lib/shield.js';

let cache = { at: 0, users: 0 };

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  if (req.method !== 'GET') {
    fail(res, 405, 'Method not allowed');
    return;
  }
  if (!rateLimit(`stats:${clientIp(req)}`, 60, 60 * 1000)) {
    fail(res, 429, 'Too many requests');
    return;
  }

  res.setHeader('Cache-Control', 'public, max-age=60');
  if (Date.now() - cache.at < 60 * 1000 && cache.users > 0) {
    res.status(200).json({ users: cache.users });
    return;
  }

  try {
    const page = await aw(
      `/databases/${DB}/collections/profiles/documents?queries[]=${q({ method: 'limit', values: [1] })}`
    );
    const users = typeof page.total === 'number' ? page.total : 0;
    cache = { at: Date.now(), users };
    res.status(200).json({ users });
  } catch (e) {
    console.error('stats', e.detail || e.message);
    if (cache.users > 0) {
      res.status(200).json({ users: cache.users });
      return;
    }
    fail(res, 500, 'Stats unavailable');
  }
}
