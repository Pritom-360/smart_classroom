import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { client, DB_ID } from '../lib/appwrite';
import { api } from '../portal/client';

export default function SquadRoom() {
  const { id } = useParams();
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const data = await api(`/api/league?view=messages&squadId=${encodeURIComponent(id)}`, { auth: true });
    setMessages(data.messages || []);
  };

  useEffect(() => {
    load().catch((error) => setMsg(error.message));
    const unsubscribe = client.subscribe(`databases.${DB_ID}.collections.squad_messages.documents`, (event) => {
      const doc = event.payload;
      if (doc?.squadId === id) setMessages((prev) => (prev.some((row) => row.$id === doc.$id) ? prev : [...prev, doc]));
    });
    const onFocus = () => load().catch(() => {});
    window.addEventListener('focus', onFocus);
    return () => {
      unsubscribe();
      window.removeEventListener('focus', onFocus);
    };
  }, [id]);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8 space-y-4">
      <Link to="/league?tab=squads" className="text-sm underline">Back to squads</Link>
      <h1 className="font-display text-3xl">Squad chat</h1>
      {msg && <p className="text-sm text-[#DC2626]">{msg}</p>}
      <div className="rounded-2xl border bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-3 max-h-[60vh] overflow-y-auto">
        {messages.map((item) => (
          <div key={item.$id}>
            <p className="text-xs text-[#6B7C77]">{item.displayName}</p>
            <p className="text-sm whitespace-pre-wrap">{item.body}</p>
          </div>
        ))}
      </div>
      <form className="flex gap-2" onSubmit={async (event) => {
        event.preventDefault();
        await api('/api/league', { auth: true, method: 'POST', body: { op: 'squad.message', squadId: id, body: text } });
        setText('');
        load();
      }}>
        <input value={text} onChange={(event) => setText(event.target.value)} maxLength={600} className="flex-1 h-10 rounded-lg border px-3 bg-transparent" placeholder="Message" />
        <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Send</button>
      </form>
    </div>
  );
}
