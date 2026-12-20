import { useEffect, useMemo, useState } from 'react';
import { api } from '../portal/client';
import { AdminBars, AdminEmpty, AdminNotice, AdminPage, AdminRow, adminField, adminGhost, adminPrimary } from '../components/AdminKit';

export default function AdminSurveys({ embedded = false }) {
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

  const body = (
    <div className="space-y-4">
      <p className="text-sm text-[#6B7C77]">{rows.length} responses</p>
      {msg && <AdminNotice tone="error">{msg}</AdminNotice>}
      <AdminBars rows={sources.map(([label, count]) => ({ label, count }))} />
      <div className="flex flex-wrap gap-2">
        <input value={q} onChange={(event) => setQ(event.target.value)} placeholder="Search" className={`${adminField} max-w-xs`} />
        <button type="button" className={adminPrimary} onClick={() => download('xlsx')}>Download Excel</button>
        <button type="button" className={adminGhost} onClick={() => download('csv')}>Download CSV</button>
      </div>
      <div className="space-y-2">
        {filtered.map((row) => (
          <AdminRow key={row.$id}>
            <div>
              <p className="font-medium">{row.userEmail}</p>
              <p className="text-xs text-[#6B7C77]">{row.source} · {row.goals} · {row.university} · {row.academicYear}</p>
            </div>
          </AdminRow>
        ))}
        {!filtered.length && <AdminEmpty>No survey responses match.</AdminEmpty>}
      </div>
    </div>
  );

  if (embedded) return body;
  return <AdminPage title="Onboarding surveys">{body}</AdminPage>;
}
