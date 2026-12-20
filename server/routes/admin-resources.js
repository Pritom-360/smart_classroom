import { fail, requireAdmin } from '../lib/guard.js';
import { aw, DB } from '../lib/guard.js';
import { guardRequest } from '../lib/shield.js';
import { invalidateSiteContext } from '../lib/site-context.js';

async function listAll(collectionId) {
  const docs = [];
  let offset = 0;
  while (docs.length < 1000) {
    const page = await aw(
      `/databases/${DB}/collections/${collectionId}/documents?queries[]=${encodeURIComponent(JSON.stringify({ method: 'limit', values: [100] }))}&queries[]=${encodeURIComponent(JSON.stringify({ method: 'offset', values: [offset] }))}`
    );
    docs.push(...(page.documents || []));
    if (!page.documents?.length || docs.length >= (page.total || 0)) break;
    offset += 100;
  }
  return docs;
}

function softwareRow(doc) {
  return {
    id: doc.$id,
    name: doc.name || '',
    description: doc.description || '',
    category: doc.category || '',
    icon: doc.icon || '',
    keywords: doc.keywords || '',
    downloadLink: doc.downloadLink || doc.url || '',
    featured: Boolean(doc.featured),
    sortOrder: Number(doc.sortOrder || 0),
  };
}

function simulatorRow(doc) {
  return {
    id: doc.$id,
    simId: doc.simId || '',
    title: doc.title || '',
    category: doc.category || '',
    source: doc.source || '',
    description: doc.description || '',
    tags: doc.tags || '',
    embedType: doc.embedType || 'iframe',
    src: doc.src || '',
    sortOrder: Number(doc.sortOrder || 0),
  };
}

export default async function handler(req, res) {
  if (!(await guardRequest(req, res))) return;
  const admin = await requireAdmin(req);
  if (!admin.ok) {
    fail(res, admin.status, admin.error);
    return;
  }
  try {
    if (req.method === 'GET') {
      const [software, simulators] = await Promise.all([listAll('software'), listAll('simulators')]);
      res.status(200).json({
        software: software.map(softwareRow),
        simulators: simulators.map(simulatorRow),
      });
      return;
    }
    if (req.method !== 'POST') {
      fail(res, 405, 'Method not allowed');
      return;
    }
    const body = req.body || {};
    const op = String(body.op || '');
    if (op === 'software.save') {
      const data = {
        name: String(body.name || '').slice(0, 255),
        description: String(body.description || '').slice(0, 4900),
        category: String(body.category || '').slice(0, 128),
        icon: String(body.icon || 'fas fa-cube').slice(0, 64),
        keywords: String(body.keywords || '').slice(0, 1000),
        downloadLink: String(body.downloadLink || '').slice(0, 2000),
        featured: Boolean(body.featured),
      };
      if (!data.name) {
        fail(res, 400, 'Name is required');
        return;
      }
      if (body.id) {
        await aw(`/databases/${DB}/collections/software/documents/${body.id}`, { method: 'PATCH', body: { data } });
      } else {
        await aw(`/databases/${DB}/collections/software/documents`, {
          method: 'POST',
          body: { documentId: 'unique()', data, permissions: ['read("any")', 'update("label:admin")', 'delete("label:admin")'] },
        });
      }
      invalidateSiteContext();
      res.status(200).json({ ok: true });
      return;
    }
    if (op === 'software.delete') {
      await aw(`/databases/${DB}/collections/software/documents/${body.id}`, { method: 'DELETE' });
      invalidateSiteContext();
      res.status(200).json({ ok: true });
      return;
    }
    if (op === 'simulator.save') {
      const data = {
        simId: String(body.simId || '').slice(0, 64),
        title: String(body.title || '').slice(0, 255),
        category: String(body.category || '').slice(0, 128),
        source: String(body.source || '').slice(0, 128),
        description: String(body.description || '').slice(0, 4900),
        tags: String(body.tags || '').slice(0, 2000),
        embedType: String(body.embedType || 'iframe').slice(0, 32),
        src: String(body.src || '').slice(0, 2000),
      };
      if (!data.simId || !data.title) {
        fail(res, 400, 'Simulator id and title are required');
        return;
      }
      if (body.id) {
        await aw(`/databases/${DB}/collections/simulators/documents/${body.id}`, { method: 'PATCH', body: { data } });
      } else {
        await aw(`/databases/${DB}/collections/simulators/documents`, {
          method: 'POST',
          body: { documentId: 'unique()', data, permissions: ['read("any")', 'update("label:admin")', 'delete("label:admin")'] },
        });
      }
      invalidateSiteContext();
      res.status(200).json({ ok: true });
      return;
    }
    if (op === 'simulator.delete') {
      await aw(`/databases/${DB}/collections/simulators/documents/${body.id}`, { method: 'DELETE' });
      invalidateSiteContext();
      res.status(200).json({ ok: true });
      return;
    }
    fail(res, 400, 'Unknown action');
  } catch (error) {
    console.error('admin-resources', error.detail || error.message);
    fail(res, 500, 'Could not update tools or labs');
  }
}
