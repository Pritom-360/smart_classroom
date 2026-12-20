/**
 * Local full-stack server for SRLeague.
 * Loads env, serves the static site, and runs /api through api/[...path].js.
 *
 *   npm run dev
 *   npm run dev:full
 *
 * Always open http://localhost:3000 — not 127.0.0.1 — so Appwrite CORS matches the localhost platform.
 *
 * This file is CommonJS because scripts/package.json sets "type": "commonjs".
 * The API handler is ESM and is loaded with dynamic import().
 */
const fs = require('fs');
const http = require('http');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 3000);

function loadEnvFile(file, override) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([^#=\s]+)\s*=\s*(.*)$/);
    if (!match) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (override || !process.env[match[1]]) process.env[match[1]] = value;
  }
}

loadEnvFile(path.join(ROOT, '.env'), false);
loadEnvFile(path.join(ROOT, 'scripts', '.env'), false);
loadEnvFile(path.join(ROOT, '.env.local'), true);

const REQUIRED = ['APPWRITE_API_KEY', 'APPWRITE_PROJECT_ID', 'RESEND_API_KEY', 'GROQ_API_KEY'];
for (const key of REQUIRED) {
  console.log(`${key}: ${process.env[key] ? 'present' : 'missing'}`);
}
console.log(`DIGEST_CRON_SECRET: ${process.env.DIGEST_CRON_SECRET ? 'present' : 'missing'}`);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.map': 'application/json; charset=utf-8',
};

function safeJoin(base, requestPath) {
  const decoded = decodeURIComponent(requestPath.split('?')[0]);
  const resolved = path.resolve(base, '.' + decoded);
  if (!resolved.startsWith(base)) return null;
  return resolved;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function createRes(nodeRes) {
  let statusCode = 200;
  return {
    status(code) {
      statusCode = code;
      nodeRes.statusCode = code;
      return this;
    },
    setHeader(name, value) {
      nodeRes.setHeader(name, value);
      return this;
    },
    getHeader(name) {
      return nodeRes.getHeader(name);
    },
    json(payload) {
      if (!nodeRes.headersSent) nodeRes.statusCode = statusCode;
      if (!nodeRes.getHeader('Content-Type')) nodeRes.setHeader('Content-Type', 'application/json; charset=utf-8');
      nodeRes.end(JSON.stringify(payload));
    },
    send(payload) {
      if (!nodeRes.headersSent) nodeRes.statusCode = statusCode;
      nodeRes.end(payload);
    },
    end(payload) {
      if (!nodeRes.headersSent) nodeRes.statusCode = statusCode;
      nodeRes.end(payload);
    },
  };
}

async function main() {
  const { default: apiHandler } = await import(pathToFileURL(path.join(ROOT, 'api', '[...path].js')).href);

  async function runApi(req, res, url) {
    const raw = await readBody(req);
    const type = String(req.headers['content-type'] || '');
    let body = {};
    if (raw.length) {
      if (type.includes('application/json')) {
        try {
          body = JSON.parse(raw.toString('utf8') || '{}');
        } catch {
          body = {};
        }
      } else {
        body = raw.toString('utf8');
      }
    }
    const query = Object.fromEntries(url.searchParams.entries());
    const fakeReq = {
      method: req.method,
      url: url.pathname + url.search,
      headers: req.headers,
      query,
      body,
    };
    const fakeRes = createRes(res);
    try {
      await apiHandler(fakeReq, fakeRes);
    } catch (error) {
      console.error('API error', url.pathname, error?.message || error);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Local API failed' }));
      }
    }
  }

  function sendFile(res, filePath) {
    const ext = path.extname(filePath).toLowerCase();
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME[ext] || 'application/octet-stream');
    fs.createReadStream(filePath).pipe(res);
  }

  function redirect(res, location, permanent) {
    res.statusCode = permanent ? 308 : 307;
    res.setHeader('Location', location);
    res.end();
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url || '/', `http://localhost:${PORT}`);
      const pathname = url.pathname;

      if (pathname === '/competition' || pathname === '/competition.html' || pathname === '/competition/') {
        redirect(res, '/app/#/compete', true);
        return;
      }
      if (pathname.startsWith('/competition/')) {
        redirect(res, `/app/#/compete/${pathname.slice('/competition/'.length)}`, true);
        return;
      }
      if (pathname === '/reset-password') {
        redirect(res, '/app/#/reset-password', false);
        return;
      }

      if (pathname === '/sitemap.xml') {
        url.pathname = '/api/catalog';
        url.searchParams.set('view', 'sitemap');
        await runApi(req, res, url);
        return;
      }
      if (pathname === '/s' || pathname === '/s/') {
        url.pathname = '/api/catalog';
        url.searchParams.set('view', 'index');
        await runApi(req, res, url);
        return;
      }
      if (pathname === '/robots.txt') {
        url.pathname = '/api/catalog';
        url.searchParams.set('view', 'robots');
        await runApi(req, res, url);
        return;
      }
      const profilePage = pathname.match(/^\/u\/([^/]+)\/?$/);
      if (profilePage) {
        url.pathname = '/api/catalog';
        url.searchParams.set('view', 'profile');
        url.searchParams.set('id', decodeURIComponent(profilePage[1]));
        await runApi(req, res, url);
        return;
      }
      if (pathname === '/gigs' || pathname === '/gigs/' || pathname === '/microjobs' || pathname === '/microjobs/') {
        url.pathname = '/api/catalog';
        url.searchParams.set('view', 'gigs');
        await runApi(req, res, url);
        return;
      }
      const gigPage = pathname.match(/^\/(?:gigs|microjobs)\/([^/]+)\/?$/);
      if (gigPage) {
        url.pathname = '/api/catalog';
        url.searchParams.set('view', 'gig');
        url.searchParams.set('id', decodeURIComponent(gigPage[1]));
        await runApi(req, res, url);
        return;
      }
      const catalogPage = pathname.match(/^\/s\/([^/]+)\/([^/]+)\/?$/);
      if (catalogPage) {
        url.pathname = '/api/catalog';
        url.searchParams.set('view', 'page');
        url.searchParams.set('kind', decodeURIComponent(catalogPage[1]));
        url.searchParams.set('id', decodeURIComponent(catalogPage[2]));
        await runApi(req, res, url);
        return;
      }

      if (pathname === '/api' || pathname.startsWith('/api/')) {
        await runApi(req, res, url);
        return;
      }

      if (pathname === '/app' || pathname === '/app/') {
        sendFile(res, path.join(ROOT, 'app', 'index.html'));
        return;
      }
      if (pathname.startsWith('/app/')) {
        const filePath = safeJoin(path.join(ROOT, 'app'), pathname.slice(4));
        if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          sendFile(res, filePath);
          return;
        }
        sendFile(res, path.join(ROOT, 'app', 'index.html'));
        return;
      }

      let filePath = safeJoin(ROOT, pathname === '/' ? '/index.html' : pathname);
      if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        if (path.basename(filePath).startsWith('.env')) {
          res.statusCode = 404;
          res.end('Not found');
          return;
        }
        sendFile(res, filePath);
        return;
      }

      if (!path.extname(pathname)) {
        const htmlPath = safeJoin(ROOT, `${pathname}.html`);
        if (htmlPath && fs.existsSync(htmlPath) && fs.statSync(htmlPath).isFile()) {
          sendFile(res, htmlPath);
          return;
        }
      }

      res.statusCode = 404;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.end('Not found');
    } catch (error) {
      console.error('Request failed', req.url, error?.message || error);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.end('Server error');
      }
    }
  });

  server.listen(PORT, 'localhost', () => {
    console.log(`SRLeague local server ready at http://localhost:${PORT}`);
    console.log('Open http://localhost:3000 — not 127.0.0.1 — so Appwrite localhost CORS works.');
  });
}

main().catch((error) => {
  console.error('Failed to start local server', error?.message || error);
  process.exit(1);
});
