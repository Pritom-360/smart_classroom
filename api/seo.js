import { fail, q, requireAdmin } from './_lib/guard.js';
import { aw, DB } from './_lib/guard.js';
import { guardRequest } from './_lib/shield.js';
import { groqJson } from './_lib/groq.js';

const COL = 'seo_entries';

function publicRow(doc) {
  if (!doc) return null;
  return {
    pageKey: doc.pageKey,
    title: doc.title || '',
    description: doc.description || '',
    keywords: doc.keywords || '',
    tags: doc.tags || '',
    h1: doc.h1 || '',
  };
}

async function byKey(pageKey) {
  const page = await aw(
    `/databases/${DB}/collections/${COL}/documents?queries[]=${q({ method: 'equal', attribute: 'pageKey', values: [pageKey] })}&queries[]=${q({ method: 'limit', values: [1] })}`
  );
  return page.documents?.[0] || null;
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  try {
    if (req.method === 'GET') {
      const pageKey = String(req.query?.page || '');
      if (pageKey) {
        res.status(200).json({ entry: publicRow(await byKey(pageKey)) });
        return;
      }
      const admin = await requireAdmin(req);
      if (!admin.ok) {
        fail(res, 401, 'Sign in as admin to list every page');
        return;
      }
      const page = await aw(
        `/databases/${DB}/collections/${COL}/documents?queries[]=${q({ method: 'limit', values: [50] })}`
      );
      res.status(200).json({ entries: (page.documents || []).map(publicRow) });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const admin = await requireAdmin(req);
    if (!admin.ok) {
      fail(res, admin.status, admin.error);
      return;
    }
    const body = req.body || {};
    const pageKey = String(body.pageKey || '').trim().slice(0, 64);
    if (!pageKey) {
      fail(res, 400, 'Page is required');
      return;
    }
    let next = {
      title: String(body.title || '').slice(0, 70),
      description: String(body.description || '').slice(0, 170),
      keywords: String(body.keywords || '').slice(0, 900),
      tags: String(body.tags || '').slice(0, 400),
      h1: String(body.h1 || '').slice(0, 90),
    };
    if (body.op === 'generate') {
      const generated = await groqJson(
        `Page: ${pageKey}\nCustom keywords the admin wants to keep: ${body.keywords || '(none)'}\nCurrent title: ${body.title || ''}\nCurrent description: ${body.description || ''}\nContext: NoteLab helps Bangladesh students with university notes by course code, admission prep, browser labs, workshops, and free or low-cost courses.`
      );
      const custom = String(body.keywords || '').split(',').map((item) => item.trim()).filter(Boolean);
      const merged = [...new Set([...custom, ...generated.keywords.split(',').map((item) => item.trim())])].filter(Boolean);
      next = { ...generated, keywords: merged.join(', ') };
      res.status(200).json({ entry: { pageKey, ...next } });
      return;
    }
    const existing = await byKey(pageKey);
    const data = { pageKey, ...next };
    if (existing) {
      await aw(`/databases/${DB}/collections/${COL}/documents/${existing.$id}`, { method: 'PATCH', body: { data } });
    } else {
      await aw(`/databases/${DB}/collections/${COL}/documents`, {
        method: 'POST',
        body: {
          documentId: 'unique()',
          data,
          permissions: ['read("label:admin")', 'update("label:admin")', 'delete("label:admin")'],
        },
      });
    }
    res.status(200).json({ ok: true, entry: data });
  } catch (error) {
    console.error('seo', error.detail || error.message);
    fail(res, error.status || 500, error.status === 400 || error.status === 502 ? error.message : 'SEO update failed');
  }
}
