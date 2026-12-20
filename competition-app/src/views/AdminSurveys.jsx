import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../portal/client';

export default function AdminSurveys() {
  const [rows, setRows] = useState([]);
  const [q, setQ] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api('/api/admin-league?view=surveys', { auth: true })
      .then((data) => setRows(data.surveys || []))
      .catch((error) => setMsg(error.message));
  }, []);

  const filtered = rows.filter((row) => `${row.userEmail} ${row.source} ${row.university}`.toLowerCase().includes(q.toLowerCase()));
  const sources = useMemo(() => {
    const map = {};
    rows.forEach((row) => { map[row.source || 'Unknown'] = (map[row.source || 'Unknown'] || 0) + 1; });
    return Object.entries(map);
  }, [rows]);

  const download = async (kind) => {
    const header = ['email', 'source', 'goals', 'university', 'year', 'note', 'status'];
    const lines = filtered.map((row) => [row.userEmail, row.source, row.goals, row.university, row.academicYear, row.improveNote, row.status]);
    if (kind === 'csv') {
      const csv = [header, ...lines].map((line) => line.map((cell) => `"${String(cell || '').replaceAll('"', '""')}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'srleague-surveys.csv';
      link.click();
      return;
    }
    const XLSX = await import('xlsx');
    const sheet = XLSX.utils.aoa_to_sheet([header, ...lines]);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Surveys');
    XLSX.writeFile(book, 'srleague-surveys.xlsx');
  };

  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Onboarding surveys</h1>
      <p className="text-sm">{rows.length} responses</p>
      {msg && <p className="text-sm text-[#DC2626]">{msg}</p>}
      <div className="space-y-1">
        {sources.map(([label, count]) => (
          <div key={label} className="text-sm flex justify-between gap-3"><span>{label}</span><span>{count}</span></div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search" className="h-10 px-3 rounded-lg border bg-transparent" />
        <button type="button" className="h-10 px-4 rounded-lg bg-[#0F766E] text-white" onClick={() => download('xlsx')}>Download Excel</button>
        <button type="button" className="h-10 px-4 rounded-lg border" onClick={() => download('csv')}>Download CSV</button>
      </div>
      <div className="space-y-2">
        {filtered.map((row) => (
          <div key={row.$id} className="rounded-xl border p-3 text-sm">
            <p>{row.userEmail} · {row.source} · {row.status}</p>
            <p className="text-[#6B7C77]">{row.goals} · {row.university} · {row.academicYear}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
