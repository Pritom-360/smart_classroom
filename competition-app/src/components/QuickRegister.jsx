import { useEffect, useState } from 'react';
import { api } from '../portal/client';

export default function QuickRegister({ kind, id, onDone }) {
  const [info, setInfo] = useState(null);
  const [fields, setFields] = useState({});
  const [teamName, setTeamName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  useEffect(() => {
    api(`/api/quick-register?kind=${encodeURIComponent(kind)}&id=${encodeURIComponent(id)}`, { auth: true })
      .then((data) => {
        setInfo(data);
        setFields(data.filled || {});
        if (data.registered) setDone('Already registered.');
      })
      .catch((err) => setError(err.message));
  }, [kind, id]);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await api('/api/quick-register', {
        auth: true,
        method: 'POST',
        body: { kind, id, teamName, fields },
      });
      setDone(result.already ? 'Already registered.' : `Registered for ${result.title}.`);
      onDone?.(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (done) return <p className="text-sm text-[#16A34A] font-medium">{done}</p>;
  if (!info && !error) return <p className="text-sm text-[#6B7C77]">Checking your saved details…</p>;

  const missing = info?.missing || [];
  return (
    <div className="space-y-3">
      {info?.identity?.name && <p className="text-sm">Using {info.identity.name}{info.identity.university ? ` · ${info.identity.university}` : ''}</p>}
      {missing.map((field) => (
        field.id === 'teamName' ? (
          <input key={field.id} value={teamName} onChange={(event) => setTeamName(event.target.value)} placeholder="Team name" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        ) : (
          <input key={field.id} value={fields[field.id] || ''} onChange={(event) => setFields({ ...fields, [field.id]: event.target.value })} placeholder={field.label} className="w-full h-10 rounded-lg border px-3 bg-transparent" />
        )
      ))}
      {error && <p className="text-sm text-[#DC2626]">{error}</p>}
      <button type="button" disabled={busy} onClick={submit} className="w-full h-10 rounded-lg bg-[#0F766E] text-white disabled:opacity-50">
        {missing.length ? 'Register with these details' : 'Register in 1 click'}
      </button>
    </div>
  );
}
