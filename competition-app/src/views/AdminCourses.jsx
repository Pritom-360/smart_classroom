import React, { useEffect, useState } from 'react';
import { databases, DB_ID, COLLECTIONS, ID, Query, publicPerms, listAll } from '../lib/appwrite';
import { Link } from 'react-router-dom';
import { Plus, Trash2, BookOpen } from 'lucide-react';

export default function AdminCourses() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    courseCode: '',
    title: '',
    subject: 'CSE',
    role: 'student',
    longDescription: '',
  });
  const [materialForm, setMaterialForm] = useState({
    courseId: '',
    type: 'pdf',
    title: '',
    url: '',
    youtubeId: '',
  });
  const [msg, setMsg] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const docs = await listAll(COLLECTIONS.courses, [Query.orderAsc('sortOrder')]);
      setCourses(docs);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const createCourse = async (e) => {
    e.preventDefault();
    setMsg('');
    await databases.createDocument(
      DB_ID,
      COLLECTIONS.courses,
      ID.unique(),
      {
        ...form,
        sortOrder: courses.length + 1,
        published: true,
      },
      publicPerms()
    );
    setForm({ courseCode: '', title: '', subject: 'CSE', role: 'student', longDescription: '' });
    setMsg('Course created');
    load();
  };

  const addMaterial = async (e) => {
    e.preventDefault();
    setMsg('');
    let type = materialForm.type;
    if (type === 'pdf' && materialForm.url.includes('drive.google.com')) type = 'drive';
    await databases.createDocument(
      DB_ID,
      COLLECTIONS.materials,
      ID.unique(),
      {
        courseId: materialForm.courseId,
        type,
        title: materialForm.title,
        url: materialForm.url,
        youtubeId: materialForm.youtubeId,
        content: '',
        sortOrder: 1,
        contributorId: '',
        showContributor: false,
        status: 'approved',
      },
      publicPerms()
    );
    setMsg('Material added');
    setMaterialForm({ courseId: materialForm.courseId, type: 'pdf', title: '', url: '', youtubeId: '' });
  };

  const removeCourse = async (id) => {
    if (!confirm('Delete this course?')) return;
    const mats = await databases.listDocuments(DB_ID, COLLECTIONS.materials, [
      Query.equal('courseId', id),
      Query.limit(100),
    ]);
    for (const m of mats.documents) {
      await databases.deleteDocument(DB_ID, COLLECTIONS.materials, m.$id);
    }
    await databases.deleteDocument(DB_ID, COLLECTIONS.courses, id);
    load();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-semibold flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-[#0F766E]" /> Courses CMS
        </h1>
        <Link to="/admin" className="text-sm text-[#0F766E]">
          Back to admin
        </Link>
      </div>
      {msg && <p className="text-sm text-emerald-700">{msg}</p>}

      <form onSubmit={createCourse} className="grid gap-3 p-4 rounded-xl border bg-white dark:bg-[#12201D]">
        <h2 className="font-medium">New course</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          <input
            className="border rounded-lg px-3 py-2"
            placeholder="CSE103"
            value={form.courseCode}
            onChange={(e) => setForm({ ...form, courseCode: e.target.value })}
            required
          />
          <input
            className="border rounded-lg px-3 py-2"
            placeholder="Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
          <input
            className="border rounded-lg px-3 py-2"
            placeholder="Subject"
            value={form.subject}
            onChange={(e) => setForm({ ...form, subject: e.target.value })}
          />
          <select
            className="border rounded-lg px-3 py-2"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            <option value="student">University (student)</option>
            <option value="candidate">Admission (candidate)</option>
          </select>
        </div>
        <textarea
          className="border rounded-lg px-3 py-2"
          placeholder="Description"
          value={form.longDescription}
          onChange={(e) => setForm({ ...form, longDescription: e.target.value })}
        />
        <button className="inline-flex items-center gap-2 bg-[#0F766E] text-white px-4 py-2 rounded-lg w-fit">
          <Plus className="w-4 h-4" /> Create
        </button>
      </form>

      <form onSubmit={addMaterial} className="grid gap-3 p-4 rounded-xl border bg-white dark:bg-[#12201D]">
        <h2 className="font-medium">Add material</h2>
        <select
          className="border rounded-lg px-3 py-2"
          value={materialForm.courseId}
          onChange={(e) => setMaterialForm({ ...materialForm, courseId: e.target.value })}
          required
        >
          <option value="">Select course</option>
          {courses.map((c) => (
            <option key={c.$id} value={c.$id}>
              {c.courseCode} — {c.title} ({c.role})
            </option>
          ))}
        </select>
        <div className="grid sm:grid-cols-2 gap-3">
          <select
            className="border rounded-lg px-3 py-2"
            value={materialForm.type}
            onChange={(e) => setMaterialForm({ ...materialForm, type: e.target.value })}
          >
            <option value="youtube">YouTube</option>
            <option value="pdf">PDF</option>
            <option value="drive">Google Drive</option>
            <option value="link">Link</option>
            <option value="text">Text</option>
          </select>
          <input
            className="border rounded-lg px-3 py-2"
            placeholder="Title"
            value={materialForm.title}
            onChange={(e) => setMaterialForm({ ...materialForm, title: e.target.value })}
          />
          <input
            className="border rounded-lg px-3 py-2"
            placeholder="URL"
            value={materialForm.url}
            onChange={(e) => setMaterialForm({ ...materialForm, url: e.target.value })}
          />
          <input
            className="border rounded-lg px-3 py-2"
            placeholder="YouTube playlist / video id"
            value={materialForm.youtubeId}
            onChange={(e) => setMaterialForm({ ...materialForm, youtubeId: e.target.value })}
          />
        </div>
        <button className="inline-flex items-center gap-2 bg-[#0F766E] text-white px-4 py-2 rounded-lg w-fit">
          <Plus className="w-4 h-4" /> Add material
        </button>
      </form>

      <div className="space-y-2">
        <h2 className="font-medium">All courses {loading ? '…' : `(${courses.length})`}</h2>
        {courses.map((c) => (
          <div
            key={c.$id}
            className="flex items-center justify-between gap-3 p-3 rounded-lg border bg-white dark:bg-[#12201D]"
          >
            <div>
              <div className="font-medium">
                {c.courseCode}: {c.title}
              </div>
              <div className="text-xs text-[#6B7C77]">
                {c.subject} · {c.role}
              </div>
            </div>
            <button
              type="button"
              onClick={() => removeCourse(c.$id)}
              className="text-red-600 p-2"
              aria-label="Delete"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
