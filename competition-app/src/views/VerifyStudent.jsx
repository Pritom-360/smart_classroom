import { useEffect, useState } from 'react';
import { api } from '../portal/client';

export default function VerifyStudent() {
  const [data, setData] = useState(null);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');

  const load = () => api('/api/verify', { auth: true }).then(setData).catch((err) => setMsg(err.message));
  useEffect(() => { load(); }, []);

  return (
    <div className="max-w-xl mx-auto px-4 py-8 space-y-4">
      <h1 className="font-display text-3xl">Verified Student</h1>
      <p className="text-sm text-[#4A5C58]">A university email ending in .edu.bd or .ac.bd can verify instantly. Otherwise send your university and student ID for admin review.</p>
      {data?.verifiedStudent && <p className="text-[#0F766E] font-medium">You already have the Verified Student badge.</p>}
      {data && !data.verifiedStudent && (
        <form className="space-y-2" onSubmit={async (event) => {
          event.preventDefault();
          try {
            const result = await api('/api/verify', { auth: true, method: 'POST', body: { note } });
            setMsg(result.verifiedStudent ? 'Verified from your university email.' : 'Request sent for admin review.');
            load();
          } catch (err) {
            setMsg(err.message);
          }
        }}>
          {data.academicEmail && <p className="text-sm">Your email looks academic. Submit to verify now.</p>}
          <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="University and student ID" className="w-full min-h-24 rounded-lg border p-3 bg-transparent" />
          <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Request verification</button>
        </form>
      )}
      {msg && <p className="text-sm">{msg}</p>}
    </div>
  );
}
