import React, { useEffect, useState } from 'react';
import { api } from '../portal/client';
import AdminDrawer from '../components/AdminDrawer';
import LoadGate from '../components/LoadGate';

const blankTool = { id: '', name: '', description: '', category: '', icon: 'fas fa-cube', keywords: '', downloadLink: '', featured: false };
const blankLab = { id: '', simId: '', title: '', category: 'Physics', source: '', description: '', tags: '', embedType: 'iframe', src: '' };

export default function AdminResources() {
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
        <h1 className="font-display text-3xl">Tools & labs</h1>
        <div className="flex gap-2">
          <button type="button" className={`h-9 px-3 rounded-lg ${tab === 'tools' ? 'bg-[#0F766E] text-white' : 'border'}`} onClick={() => setTab('tools')}>Tools</button>
          <button type="button" className={`h-9 px-3 rounded-lg ${tab === 'labs' ? 'bg-[#0F766E] text-white' : 'border'}`} onClick={() => setTab('labs')}>Labs</button>
        </div>
      </div>
      <p className="text-sm text-[#4A5C58]">Public labs still fall back to the built-in simulator list when the Appwrite labs collection is empty. Tools saved here appear on the Tools page.</p>
      {msg && <p className="text-sm">{msg}</p>}
      {tab === 'tools' && (
        <div className="space-y-2">
          <button type="button" className="h-10 px-4 rounded-lg bg-[#0F766E] text-white" onClick={() => setTool(blankTool)}>New tool</button>
          {(data?.software || []).map((item) => (
            <div key={item.id} className="rounded-xl border p-3 flex justify-between gap-3 bg-[#FFFFFF] dark:bg-[#12201D]">
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-sm text-[#6B7C77]">{item.category}</p>
              </div>
              <button type="button" className="underline text-sm" onClick={() => setTool(item)}>Edit</button>
            </div>
          ))}
        </div>
      )}
      {tab === 'labs' && (
        <div className="space-y-2">
          <button type="button" className="h-10 px-4 rounded-lg bg-[#0F766E] text-white" onClick={() => setLab(blankLab)}>New lab</button>
          {(data?.simulators || []).map((item) => (
            <div key={item.id} className="rounded-xl border p-3 flex justify-between gap-3 bg-[#FFFFFF] dark:bg-[#12201D]">
              <div>
                <p className="font-medium">{item.title}</p>
                <p className="text-sm text-[#6B7C77]">{item.simId} · {item.category}</p>
              </div>
              <button type="button" className="underline text-sm" onClick={() => setLab(item)}>Edit</button>
            </div>
          ))}
          {!data?.simulators?.length && <p className="text-sm text-[#6B7C77]">No Appwrite labs yet. The public Labs page keeps using the built-in list until you add some.</p>}
        </div>
      )}

      <AdminDrawer open={Boolean(tool)} title={tool?.id ? 'Edit tool' : 'New tool'} dirty onClose={() => setTool(null)} saving={saving} onSave={() => save('software.save', tool, () => setTool(null))} onDelete={tool?.id ? () => save('software.delete', { id: tool.id }, () => setTool(null)) : null}>
        {tool && (
          <>
            <input className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="Name" value={tool.name} onChange={(event) => setTool({ ...tool, name: event.target.value })} />
            <input className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="Category" value={tool.category} onChange={(event) => setTool({ ...tool, category: event.target.value })} />
            <input className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="Download link" value={tool.downloadLink} onChange={(event) => setTool({ ...tool, downloadLink: event.target.value })} />
            <textarea className="w-full min-h-24 rounded-lg border p-3 bg-transparent" placeholder="Description" value={tool.description} onChange={(event) => setTool({ ...tool, description: event.target.value })} />
          </>
        )}
      </AdminDrawer>

      <AdminDrawer open={Boolean(lab)} title={lab?.id ? 'Edit lab' : 'New lab'} dirty onClose={() => setLab(null)} saving={saving} onSave={() => save('simulator.save', lab, () => setLab(null))} onDelete={lab?.id ? () => save('simulator.delete', { id: lab.id }, () => setLab(null)) : null}>
        {lab && (
          <>
            <input className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="Lab id" value={lab.simId} onChange={(event) => setLab({ ...lab, simId: event.target.value })} />
            <input className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="Title" value={lab.title} onChange={(event) => setLab({ ...lab, title: event.target.value })} />
            <input className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="Category" value={lab.category} onChange={(event) => setLab({ ...lab, category: event.target.value })} />
            <input className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="Embed URL" value={lab.src} onChange={(event) => setLab({ ...lab, src: event.target.value })} />
            <textarea className="w-full min-h-24 rounded-lg border p-3 bg-transparent" placeholder="Description" value={lab.description} onChange={(event) => setLab({ ...lab, description: event.target.value })} />
          </>
        )}
      </AdminDrawer>
    </div>
  );
}
