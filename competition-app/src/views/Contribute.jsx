import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { databases, DB_ID, COLLECTIONS, ID, Query, userPerms, listAll } from '../lib/appwrite';
import { logActivity } from './StudyLibrary';
import { Link } from 'react-router-dom';

export default function Contribute() {
  const { user, profile } = useAuth();
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState({
    targetCourseId: '',
    type: 'youtube',
    title: '',
    url: '',
    youtubeId: '',
    content: '',
    showContributor: true,
  });
  const [proposal, setProposal] = useState({
    courseCode: '',
    title: '',
    subject: 'CSE',
    role: 'student',
    why: '',
    description: '',
    materialTitle: '',
    materialType: 'youtube',
    materialUrl: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [customSubject, setCustomSubject] = useState('');

  useEffect(() => {
    listAll(COLLECTIONS.courses, [Query.equal('published', true)]).then(setCourses);
  }, []);

  const proposeSubject = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!user) {
      setErr('Sign in to propose a subject.');
      return;
    }
    const subjectName = proposal.subject === '__other' ? customSubject.trim() : proposal.subject;
    if (!subjectName) {
      setErr('Type the department name.');
      return;
    }
    const code = proposal.courseCode.trim().toUpperCase();
    if (!/^[A-Z]{2,6}\d{2,4}[A-Z]?$/.test(code)) {
      setErr('Use a course code like CSE110 or MATH101.');
      return;
    }
    setBusy(true);
    try {
      await databases.createDocument(
        DB_ID,
        COLLECTIONS.contribution_requests,
        ID.unique(),
        {
          userId: user.$id,
          targetCourseId: 'proposed',
          type: 'subject',
          title: proposal.title.trim(),
          url: proposal.materialUrl.trim(),
          youtubeId: code,
          content: JSON.stringify({
            kind: 'subject',
            subject: subjectName,
            role: proposal.role,
            why: proposal.why.trim(),
            description: proposal.description.trim(),
            materialTitle: proposal.materialTitle.trim(),
            materialType: proposal.materialType,
            proposerName: profile?.fullName || user.name || '',
            proposerEmail: user.email || '',
          }),
          fileId: '',
          status: 'pending',
          reviewerNote: '',
          showContributor: true,
        },
        userPerms(user.$id)
      );
      await logActivity(user.$id, 'subject_proposal', { courseCode: code, title: proposal.title });
      setMsg('Proposal sent. An admin will audit it. If approved, the subject is added to the course list.');
      setProposal({ ...proposal, courseCode: '', title: '', why: '', description: '', materialTitle: '', materialUrl: '', subject: 'CSE' });
      setCustomSubject('');
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!user) {
      setErr('Sign in to contribute.');
      return;
    }
    setBusy(true);
    try {
      await databases.createDocument(
        DB_ID,
        COLLECTIONS.contribution_requests,
        ID.unique(),
        {
          userId: user.$id,
          targetCourseId: form.targetCourseId,
          type: form.type,
          title: form.title,
          url: form.url,
          youtubeId: form.youtubeId,
          content: form.content,
          fileId: '',
          status: 'pending',
          reviewerNote: '',
          showContributor: form.showContributor && profile?.showAsContributor !== false,
        },
        userPerms(user.$id)
      );
      await logActivity(user.$id, 'contribute_submit', { title: form.title, type: form.type });
      setMsg('Submitted. An admin will review before it appears on the course.');
      setForm({ ...form, title: '', url: '', youtubeId: '', content: '' });
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-10 space-y-4">
      <h1 className="text-2xl font-semibold">Contribute</h1>
      <p className="text-sm text-[#6B7C77]">
        Propose a subject that is missing, or add a link to a course that already exists. Nothing goes live until an admin approves it.
      </p>
      {!user && (
        <p className="text-sm">
          <Link className="text-[#0F766E]" to="/login">
            Sign in
          </Link>{' '}
          first.
        </p>
      )}
      <form onSubmit={proposeSubject} className="space-y-3 p-4 border rounded-xl bg-white dark:bg-[#12201D]">
        <h2 className="font-medium">Propose a subject</h2>
        <p className="text-sm text-[#6B7C77]">Tell us which course is missing and why students need it. You can attach one starter material.</p>
        <input className="w-full border rounded-lg px-3 py-2" placeholder="Course code, e.g. CSE110" value={proposal.courseCode} onChange={(e) => setProposal({ ...proposal, courseCode: e.target.value.toUpperCase() })} required />
        <input className="w-full border rounded-lg px-3 py-2" placeholder="Subject title" value={proposal.title} onChange={(e) => setProposal({ ...proposal, title: e.target.value })} required />
        <div className="grid grid-cols-2 gap-2">
          <select className="border rounded-lg px-3 py-2" value={proposal.subject} onChange={(e) => setProposal({ ...proposal, subject: e.target.value })}>
            {['CSE', 'EEE', 'MATH', 'PHY', 'CHEM', 'ENG', 'BBA', 'GEN'].map((item) => <option key={item} value={item}>{item}</option>)}
            <option value="__other">Other</option>
          </select>
          <select className="border rounded-lg px-3 py-2" value={proposal.role} onChange={(e) => setProposal({ ...proposal, role: e.target.value })}>
            <option value="student">University course</option>
            <option value="candidate">Admission prep</option>
          </select>
        </div>
        {proposal.subject === '__other' && (
          <input className="w-full border rounded-lg px-3 py-2" placeholder="Your department, e.g. LAW or ARCH" value={customSubject} onChange={(e) => setCustomSubject(e.target.value)} required />
        )}
        <textarea className="w-full min-h-20 border rounded-lg px-3 py-2" placeholder="Why should this subject be added?" value={proposal.why} onChange={(e) => setProposal({ ...proposal, why: e.target.value })} required />
        <textarea className="w-full min-h-20 border rounded-lg px-3 py-2" placeholder="What should the page cover?" value={proposal.description} onChange={(e) => setProposal({ ...proposal, description: e.target.value })} />
        <input className="w-full border rounded-lg px-3 py-2" placeholder="Optional material title" value={proposal.materialTitle} onChange={(e) => setProposal({ ...proposal, materialTitle: e.target.value })} />
        <select className="w-full border rounded-lg px-3 py-2" value={proposal.materialType} onChange={(e) => setProposal({ ...proposal, materialType: e.target.value })}>
          <option value="youtube">YouTube</option>
          <option value="drive">Google Drive</option>
          <option value="pdf">PDF</option>
          <option value="link">Link</option>
        </select>
        <input className="w-full border rounded-lg px-3 py-2" placeholder="Optional material URL" value={proposal.materialUrl} onChange={(e) => setProposal({ ...proposal, materialUrl: e.target.value })} />
        <button className="bg-[#0F766E] hover:bg-[#0D9488] text-white px-4 py-2 rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-wait" disabled={!user || busy}>
          {busy ? 'Sending…' : 'Send subject proposal'}
        </button>
      </form>
      <form onSubmit={submit} className="space-y-3 p-4 border rounded-xl bg-white dark:bg-[#12201D]">
        <h2 className="font-medium">Add a resource to an existing course</h2>
        <select
          className="w-full border rounded-lg px-3 py-2"
          required
          value={form.targetCourseId}
          onChange={(e) => setForm({ ...form, targetCourseId: e.target.value })}
        >
          <option value="">Select course</option>
          {courses.map((c) => (
            <option key={c.$id} value={c.$id}>
              {c.courseCode} — {c.title}
            </option>
          ))}
        </select>
        <select
          className="w-full border rounded-lg px-3 py-2"
          value={form.type}
          onChange={(e) => setForm({ ...form, type: e.target.value })}
        >
          <option value="youtube">YouTube</option>
          <option value="drive">Google Drive</option>
          <option value="pdf">PDF</option>
          <option value="link">Link</option>
        </select>
        <input
          className="w-full border rounded-lg px-3 py-2"
          placeholder="Title"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          required
        />
        <input
          className="w-full border rounded-lg px-3 py-2"
          placeholder="URL"
          value={form.url}
          onChange={(e) => setForm({ ...form, url: e.target.value })}
        />
        <input
          className="w-full border rounded-lg px-3 py-2"
          placeholder="YouTube id (optional)"
          value={form.youtubeId}
          onChange={(e) => setForm({ ...form, youtubeId: e.target.value })}
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.showContributor}
            onChange={(e) => setForm({ ...form, showContributor: e.target.checked })}
          />
          Show my name if approved
        </label>
        <button className="bg-[#0F766E] hover:bg-[#0D9488] text-white px-4 py-2 rounded-lg cursor-pointer disabled:opacity-50 disabled:cursor-wait" disabled={!user || busy}>
          {busy ? 'Sending…' : 'Submit for review'}
        </button>
      </form>
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
    </div>
  );
}
