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

  const readProposal = (row) => {
    try {
      const data = JSON.parse(row.content || '{}');
      if (data && data.kind === 'subject') return data;
    } catch {
      /* older rows store plain text */
    }
    return null;
  };

  const decide = async (row, status) => {
    setMsg('');
    const proposal = readProposal(row);
    try {

    if (status === 'approved' && proposal) {
      const code = String(row.youtubeId || '').trim().toUpperCase();
      const role = proposal.role === 'candidate' ? 'candidate' : 'student';
      const existing = await databases.listDocuments(DB_ID, COLLECTIONS.courses, [
        Query.equal('courseCode', code),
        Query.equal('role', role),
        Query.limit(1),
      ]);
      if (existing.documents[0]) {
        setMsg(`${code} is already on the site. Reject this proposal or edit it in Courses CMS.`);
        return;
      }
      const course = await databases.createDocument(
        DB_ID,
        COLLECTIONS.courses,
        ID.unique(),
        {
          courseCode: code,
          title: row.title || code,
          subject: proposal.subject || 'GEN',
          role,
          longDescription: [proposal.description, proposal.why ? `Proposed because: ${proposal.why}` : ''].filter(Boolean).join('\n\n'),
          sortOrder: 500,
          published: true,
        },
        publicPerms()
      );
      if (row.url) {
        await databases.createDocument(
          DB_ID,
          COLLECTIONS.materials,
          ID.unique(),
          {
            courseId: course.$id,
            type: proposal.materialType || 'link',
            title: proposal.materialTitle || row.title || code,
            url: row.url,
            youtubeId: '',
            content: '',
            sortOrder: 1,
            contributorId: row.userId,
            showContributor: true,
            status: 'approved',
          },
          publicPerms()
        );
      }
    }

    await databases.updateDocument(DB_ID, COLLECTIONS.contribution_requests, row.$id, { status });

    if (status === 'approved' && !proposal) {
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

    setMsg(status === 'approved' && proposal ? 'Subject added to the course list.' : `Marked ${status}`);
    load();
    } catch (error) {
      setMsg(error.message || 'Could not update that item.');
    }
  };

  const proposals = rows.filter((row) => readProposal(row));
  const resources = rows.filter((row) => !readProposal(row));

  const SubjectCard = ({ row }) => {
    const proposal = readProposal(row);
    if (!proposal) return null;
    return (
      <div className="p-4 border rounded-xl bg-white dark:bg-[#12201D] space-y-2">
        <div className="font-medium">{row.youtubeId} — {row.title}</div>
        <p className="text-sm text-[#6B7C77]">{proposal.subject} · {proposal.role === 'candidate' ? 'Admission prep' : 'University course'}</p>
        <p className="text-sm whitespace-pre-wrap">{proposal.why}</p>
        {proposal.description && <p className="text-sm whitespace-pre-wrap">{proposal.description}</p>}
        {row.url && <p className="text-sm break-all">Starter material: {proposal.materialTitle || proposal.materialType} · {row.url}</p>}
        <p className="text-xs">Proposed by {proposal.proposerName || 'a student'}{proposal.proposerEmail ? ` · ${proposal.proposerEmail}` : ''}</p>
        <div className="flex gap-2">
          <button type="button" onClick={() => decide(row, 'approved')} className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D9488] text-white text-sm cursor-pointer">Approve and add subject</button>
          <button type="button" onClick={() => decide(row, 'rejected')} className="px-3 py-1.5 rounded-lg border text-sm cursor-pointer hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">Reject</button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-8">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-semibold">Audit queue</h1>
        <Link to="/admin" className="text-sm text-[#0F766E]">
          Back
        </Link>
      </div>
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Proposed subjects</h2>
        <p className="text-sm text-[#6B7C77]">Approve a proposal to publish that subject on the course list.</p>
        <div className="max-h-[32rem] overflow-y-auto space-y-3 pr-1">
          {proposals.map((row) => <SubjectCard key={row.$id} row={row} />)}
          {!proposals.length && <p className="text-[#6B7C77]">No subject proposals.</p>}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Resource links</h2>
        {resources.length === 0 && <p className="text-[#6B7C77]">No pending links.</p>}
        {resources.map((r) => (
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
              className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#0D9488] text-white text-sm cursor-pointer"
            >
              Approve
            </button>
            <button
              type="button"
              onClick={() => decide(r, 'rejected')}
              className="px-3 py-1.5 rounded-lg border text-sm cursor-pointer hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]"
            >
              Reject
            </button>
          </div>
        </div>
        ))}
      </section>
    </div>
  );
}
