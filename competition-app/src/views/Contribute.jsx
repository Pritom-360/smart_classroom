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
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    listAll(COLLECTIONS.courses, [Query.equal('published', true)]).then(setCourses);
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!user) {
      setErr('Sign in to contribute.');
      return;
    }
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
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-10 space-y-4">
      <h1 className="text-2xl font-semibold">Contribute a resource</h1>
      <p className="text-sm text-[#6B7C77]">
        YouTube, Drive, or PDF links stay pending until an admin approves them.
      </p>
      {!user && (
        <p className="text-sm">
          <Link className="text-[#0F766E]" to="/login">
            Sign in
          </Link>{' '}
          first.
        </p>
      )}
      <form onSubmit={submit} className="space-y-3 p-4 border rounded-xl bg-white dark:bg-[#12201D]">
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
        <button className="bg-[#0F766E] text-white px-4 py-2 rounded-lg" disabled={!user}>
          Submit for review
        </button>
      </form>
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}
      {err && <p className="text-sm text-red-600">{err}</p>}
    </div>
  );
}
