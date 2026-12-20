import { useEffect, useState } from 'react';
import { api } from '../portal/client';
import AdminDrawer from '../components/AdminDrawer';
import LoadGate from '../components/LoadGate';
import {
  AdminEmpty,
  AdminNotice,
  AdminRow,
  AdminTabs,
  adminArea,
  adminDanger,
  adminField,
  adminGhost,
  adminPrimary,
} from '../components/AdminKit';

const blankTool = { id: '', name: '', description: '', category: '', icon: 'fas fa-cube', keywords: '', downloadLink: '', featured: false };
const blankLab = { id: '', simId: '', title: '', category: 'Physics', source: '', description: '', tags: '', embedType: 'iframe', src: '' };

export default function AdminResources({ embedded = false }) {
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('tools');
  const [tool, setTool] = useState(null);
  const [lab, setLab] = useState(null);
  const [msg, setMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const next = await api('/api/admin-resources', { auth: true });
    setData(next);
  };

  useEffect(() => {
    load().catch((error) => setMsg(error.message));
  }, []);

  const save = async (op, body, close) => {
    setSaving(true);
    setMsg('');
    try {
      await api('/api/admin-resources', { auth: true, method: 'POST', body: { op, ...body } });
      await load();
      close();
      setMsg('Saved');
    } catch (error) {
      setMsg(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <LoadGate active={!data && !msg} label="Loading tools and labs" />
      <div className="flex flex-wrap justify-between gap-3">
        {!embedded && <h1 className="font-display text-3xl">Tools & labs</h1>}
        <AdminTabs tabs={[['tools', 'Tools'], ['labs', 'Labs']]} value={tab} onChange={setTab} />
      </div>
      <p className="text-sm text-[#4A5C58]">Public labs still fall back to the built-in simulator list when the Appwrite labs collection is empty. Tools saved here appear on the Tools page.</p>
      {msg && <AdminNotice>{msg}</AdminNotice>}
      {tab === 'tools' && (
        <div className="space-y-2">
          <button type="button" className={adminPrimary} onClick={() => setTool(blankTool)}>+ New tool</button>
          {(data?.software || []).map((item) => (
            <AdminRow key={item.id}>
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-sm text-[#6B7C77]">{item.category}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" className={adminGhost} onClick={() => setTool(item)}>Edit</button>
                <button type="button" className={adminDanger} onClick={() => { if (window.confirm(`Delete ${item.name}?`)) save('software.delete', { id: item.id }, () => {}); }}>Delete</button>
              </div>
            </AdminRow>
          ))}
          {!data?.software?.length && <AdminEmpty>No tools yet.</AdminEmpty>}
        </div>
      )}
      {tab === 'labs' && (
        <div className="space-y-2">
          <button type="button" className={adminPrimary} onClick={() => setLab(blankLab)}>+ New lab</button>
          {(data?.simulators || []).map((item) => (
            <AdminRow key={item.id}>
              <div>
                <p className="font-medium">{item.title}</p>
                <p className="text-sm text-[#6B7C77]">{item.simId} · {item.category}</p>
              </div>
              <div className="flex gap-2">
                <button type="button" className={adminGhost} onClick={() => setLab(item)}>Edit</button>
                <button type="button" className={adminDanger} onClick={() => { if (window.confirm(`Delete ${item.title}?`)) save('simulator.delete', { id: item.id }, () => {}); }}>Delete</button>
              </div>
            </AdminRow>
          ))}
          {!data?.simulators?.length && <AdminEmpty>No Appwrite labs yet. The public Labs page keeps using the built-in list until you add some.</AdminEmpty>}
        </div>
      )}

      <AdminDrawer open={Boolean(tool)} title={tool?.id ? 'Edit tool' : 'New tool'} dirty onClose={() => setTool(null)} saving={saving} onSave={() => save('software.save', tool, () => setTool(null))} onDelete={tool?.id ? () => save('software.delete', { id: tool.id }, () => setTool(null)) : null}>
        {tool && (
          <>
            <input className={adminField} placeholder="Name" value={tool.name} onChange={(event) => setTool({ ...tool, name: event.target.value })} />
            <input className={adminField} placeholder="Category" value={tool.category} onChange={(event) => setTool({ ...tool, category: event.target.value })} />
            <input className={adminField} placeholder="Download link" value={tool.downloadLink} onChange={(event) => setTool({ ...tool, downloadLink: event.target.value })} />
            <textarea className={adminArea} placeholder="Description" value={tool.description} onChange={(event) => setTool({ ...tool, description: event.target.value })} />
          </>
        )}
      </AdminDrawer>

      <AdminDrawer open={Boolean(lab)} title={lab?.id ? 'Edit lab' : 'New lab'} dirty onClose={() => setLab(null)} saving={saving} onSave={() => save('simulator.save', lab, () => setLab(null))} onDelete={lab?.id ? () => save('simulator.delete', { id: lab.id }, () => setLab(null)) : null}>
        {lab && (
          <>
            <input className={adminField} placeholder="Lab id" value={lab.simId} onChange={(event) => setLab({ ...lab, simId: event.target.value })} />
            <input className={adminField} placeholder="Title" value={lab.title} onChange={(event) => setLab({ ...lab, title: event.target.value })} />
            <input className={adminField} placeholder="Category" value={lab.category} onChange={(event) => setLab({ ...lab, category: event.target.value })} />
            <input className={adminField} placeholder="Embed URL" value={lab.src} onChange={(event) => setLab({ ...lab, src: event.target.value })} />
            <textarea className={adminArea} placeholder="Description" value={lab.description} onChange={(event) => setLab({ ...lab, description: event.target.value })} />
          </>
        )}
      </AdminDrawer>
    </div>
  );
}
