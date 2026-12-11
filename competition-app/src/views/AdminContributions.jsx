import React, { useEffect, useState } from 'react';
import { databases, DB_ID, COLLECTIONS, ID, Query, publicPerms, listAll } from '../lib/appwrite';
import { Link } from 'react-router-dom';
import { sendAdminMail } from '../lib/mail';

export default function AdminContributions() {
  const [rows, setRows] = useState([]);
  const [msg, setMsg] = useState('');

  const load = async () => {
    const docs = await listAll(COLLECTIONS.contribution_requests, [
      Query.equal('status', 'pending'),
      Query.orderDesc('$createdAt'),
    ]);
    setRows(docs);
  };

  useEffect(() => {
    load();
  }, []);

  const decide = async (row, status) => {
    setMsg('');
    await databases.updateDocument(DB_ID, COLLECTIONS.contribution_requests, row.$id, { status });

    if (status === 'approved') {
      await databases.createDocument(
        DB_ID,
        COLLECTIONS.materials,
        ID.unique(),
        {
          courseId: row.targetCourseId,
          type: row.type,
          title: row.title || '',
          url: row.url || '',
          youtubeId: row.youtubeId || '',
          content: row.content || '',
          sortOrder: 99,
          contributorId: row.showContributor ? row.userId : '',
          showContributor: Boolean(row.showContributor),
          status: 'approved',
        },
        publicPerms()
      );

      try {
        const profiles = await databases.listDocuments(DB_ID, COLLECTIONS.profiles, [
          Query.equal('userId', row.userId),
          Query.limit(1),
        ]);
        const email = profiles.documents[0]?.email;
        if (email) {
          await sendAdminMail({
            toEmail: email,
            subject: 'Your NoteLab contribution was approved',
            bodyHtml: `<p>Your contribution <strong>${row.title || row.type}</strong> is now live.</p>`,
            kind: 'contribution_approved',
            segment: 'direct',
          });
        }
      } catch {
        /* mail optional */
      }
    }

    setMsg(`Marked ${status}`);
    load();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-semibold">Pending contributions</h1>
        <Link to="/admin" className="text-sm text-[#0F766E]">
          Back
        </Link>
      </div>
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
      {rows.length === 0 && <p className="text-[#6B7C77]">No pending items.</p>}
      {rows.map((r) => (
        <div key={r.$id} className="p-4 border rounded-xl bg-white dark:bg-[#12201D] space-y-2">
          <div className="font-medium">
            {r.type}: {r.title || '(untitled)'}
          </div>
          <div className="text-sm text-[#6B7C77] break-all">{r.url || r.youtubeId || r.content}</div>
          <div className="text-xs">Course: {r.targetCourseId}</div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => decide(r, 'approved')}
              className="px-3 py-1.5 rounded-lg bg-[#0F766E] text-white text-sm"
            >
              Approve
            </button>
            <button
              type="button"
              onClick={() => decide(r, 'rejected')}
              className="px-3 py-1.5 rounded-lg border text-sm"
            >
              Reject
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
