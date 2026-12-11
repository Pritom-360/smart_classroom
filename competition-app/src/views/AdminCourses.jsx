import React, { useEffect, useMemo, useState } from 'react';
import { databases, DB_ID, COLLECTIONS, ID, Query, publicPerms, listAll } from '../lib/appwrite';
import { Link } from 'react-router-dom';
import { Plus, Trash2, BookOpen, Pencil } from 'lucide-react';

const CATALOG = '__SUBJECTS__';
const STARTER = ['CSE', 'EEE', 'MATH', 'PHY', 'CHEM', 'ENG', 'BBA', 'GEN'];
const field = 'border rounded-lg px-3 py-2 bg-transparent';
const btn = 'inline-flex items-center gap-2 bg-[#0F766E] hover:bg-[#0D9488] text-white px-4 py-2 rounded-lg cursor-pointer disabled:opacity-50';
const ghost = 'inline-flex items-center gap-2 border px-3 py-2 rounded-lg cursor-pointer hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]';

const blankCourse = { courseCode: '', title: '', subject: 'CSE', role: 'student', longDescription: '' };
const blankMaterial = { id: '', courseId: '', type: 'pdf', title: '', url: '', youtubeId: '' };

function namesFrom(text) {
  return [...new Set(String(text || '').split('\n').map((item) => item.trim()).filter(Boolean))];
}

export default function AdminCourses() {
  const [courses, setCourses] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [extras, setExtras] = useState([]);
  const [catalogId, setCatalogId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState(blankCourse);
  const [editingCourse, setEditingCourse] = useState('');
  const [materialForm, setMaterialForm] = useState(blankMaterial);
  const [newSubject, setNewSubject] = useState('');
  const [renameTo, setRenameTo] = useState('');
  const [renameFrom, setRenameFrom] = useState('');

  const realCourses = courses.filter((course) => course.courseCode !== CATALOG);

  const subjects = useMemo(() => {
    const fromCourses = realCourses.map((course) => course.subject).filter(Boolean);
    const base = extras.length ? extras : STARTER;
    return [...new Set([...base, ...fromCourses])].sort((a, b) => a.localeCompare(b));
  }, [realCourses, extras]);

  const courseMaterials = materials.filter((item) => item.courseId === materialForm.courseId);

  const load = async () => {
    setLoading(true);
    try {
      const [docs, mats] = await Promise.all([
        listAll(COLLECTIONS.courses, [Query.orderAsc('sortOrder')]),
        listAll(COLLECTIONS.materials, []),
      ]);
      setCourses(docs);
      setMaterials(mats);
      const catalog = docs.find((course) => course.courseCode === CATALOG);
      setCatalogId(catalog?.$id || '');
      setExtras(namesFrom(catalog?.longDescription));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const saveExtras = async (list) => {
    const data = {
      courseCode: CATALOG,
      title: 'Subject catalog',
      subject: 'GEN',
      role: 'student',
      longDescription: [...new Set(list)].join('\n'),
      sortOrder: 0,
      published: false,
    };
    if (catalogId) {
      await databases.updateDocument(DB_ID, COLLECTIONS.courses, catalogId, data);
      return catalogId;
    }
    const created = await databases.createDocument(DB_ID, COLLECTIONS.courses, ID.unique(), data, publicPerms());
    setCatalogId(created.$id);
    return created.$id;
  };

  const addSubject = async (event) => {
    event.preventDefault();
    const name = newSubject.trim();
    if (!name) return;
    if (subjects.some((item) => item.toLowerCase() === name.toLowerCase())) {
      setMsg('That subject is already in the list.');
      return;
    }
    setBusy(true);
    setMsg('');
    try {
      await saveExtras([...subjects, name]);
      setNewSubject('');
      setMsg(`Subject “${name}” added. Use it when you create a course.`);
      await load();
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  const renameSubject = async (event) => {
    event.preventDefault();
    const from = renameFrom.trim();
    const to = renameTo.trim();
    if (!from || !to) return;
    setBusy(true);
    setMsg('');
    try {
      const targets = realCourses.filter((course) => course.subject === from);
      for (const course of targets) {
        await databases.updateDocument(DB_ID, COLLECTIONS.courses, course.$id, { subject: to });
      }
      await saveExtras(subjects.map((item) => (item === from ? to : item)));
      setRenameFrom('');
      setRenameTo('');
      setMsg(`Renamed ${from} to ${to} on ${targets.length} course${targets.length === 1 ? '' : 's'}.`);
      await load();
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  const deleteSubject = async (name) => {
    const used = realCourses.filter((course) => course.subject === name).length;
    if (used) {
      setMsg(`${name} is used by ${used} course${used === 1 ? '' : 's'}. Rename it, or edit those courses first.`);
      return;
    }
    if (!window.confirm(`Remove the subject “${name}”?`)) return;
    setBusy(true);
    try {
      await saveExtras(subjects.filter((item) => item !== name));
      setMsg(`Removed ${name}.`);
      await load();
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  const saveCourse = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMsg('');
    const payload = {
      courseCode: form.courseCode.trim().toUpperCase(),
      title: form.title.trim(),
      subject: form.subject.trim() || 'GEN',
      role: form.role,
      longDescription: form.longDescription || '',
    };
    try {
      if (editingCourse) {
        await databases.updateDocument(DB_ID, COLLECTIONS.courses, editingCourse, payload);
        setMsg('Course updated');
      } else {
        await databases.createDocument(
          DB_ID,
          COLLECTIONS.courses,
          ID.unique(),
          { ...payload, sortOrder: realCourses.length + 1, published: true },
          publicPerms()
        );
        setMsg('Course created');
      }
      setForm({ ...blankCourse, subject: payload.subject });
      setEditingCourse('');
      await load();
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  const saveMaterial = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMsg('');
    let type = materialForm.type;
    if (type === 'pdf' && materialForm.url.includes('drive.google.com')) type = 'drive';
    const payload = {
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
    };
    try {
      if (materialForm.id) {
        await databases.updateDocument(DB_ID, COLLECTIONS.materials, materialForm.id, payload);
        setMsg('Material updated');
      } else {
        await databases.createDocument(DB_ID, COLLECTIONS.materials, ID.unique(), payload, publicPerms());
        setMsg('Material added');
      }
      setMaterialForm({ ...blankMaterial, courseId: materialForm.courseId });
      await load();
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  const removeCourse = async (id) => {
    if (!window.confirm('Delete this course and its materials?')) return;
    setBusy(true);
    try {
      const mats = materials.filter((item) => item.courseId === id);
      for (const item of mats) await databases.deleteDocument(DB_ID, COLLECTIONS.materials, item.$id);
      await databases.deleteDocument(DB_ID, COLLECTIONS.courses, id);
      setMsg('Course deleted');
      await load();
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  const removeMaterial = async (id) => {
    if (!window.confirm('Delete this material?')) return;
    setBusy(true);
    try {
      await databases.deleteDocument(DB_ID, COLLECTIONS.materials, id);
      setMsg('Material deleted');
      await load();
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-10 space-y-8">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-semibold flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-[#0F766E]" /> Courses CMS
        </h1>
        <Link to="/admin" className="text-sm text-[#0F766E]">Back to admin</Link>
      </div>
      {msg && <p className="text-sm rounded-lg border border-[#0F1C1A]/10 px-3 py-2">{msg}</p>}

      <section className="grid gap-3 p-4 rounded-xl border bg-white dark:bg-[#12201D]">
        <h2 className="font-medium">Subjects</h2>
        <p className="text-sm text-[#6B7C77]">These group the course pages. Add one that is not in the list, rename it, or remove it when no course uses it.</p>
        <form onSubmit={addSubject} className="flex flex-wrap gap-2">
          <input className={`${field} flex-1 min-w-[12rem]`} placeholder="New subject, e.g. LAW" value={newSubject} onChange={(e) => setNewSubject(e.target.value)} />
          <button className={btn} disabled={busy}>Add subject</button>
        </form>
        <form onSubmit={renameSubject} className="flex flex-wrap gap-2">
          <select className={field} value={renameFrom} onChange={(e) => setRenameFrom(e.target.value)} required>
            <option value="">Rename this subject</option>
            {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <input className={field} placeholder="New name" value={renameTo} onChange={(e) => setRenameTo(e.target.value)} required />
          <button className={ghost} disabled={busy}>Rename</button>
        </form>
        <div className="flex flex-wrap gap-2">
          {subjects.map((item) => (
            <span key={item} className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm">
              {item}
              <button type="button" className="text-red-600 cursor-pointer" onClick={() => deleteSubject(item)} aria-label={`Remove ${item}`}>×</button>
            </span>
          ))}
        </div>
      </section>

      <form onSubmit={saveCourse} className="grid gap-3 p-4 rounded-xl border bg-white dark:bg-[#12201D]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-medium">{editingCourse ? 'Edit course' : 'New course'}</h2>
          {editingCourse && <button type="button" className={ghost} onClick={() => { setEditingCourse(''); setForm(blankCourse); }}>Cancel edit</button>}
        </div>
        <div className="grid sm:grid-cols-2 gap-3">
          <input className={field} placeholder="CSE103" value={form.courseCode} onChange={(e) => setForm({ ...form, courseCode: e.target.value })} required />
          <input className={field} placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <select className={field} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
            {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <select className={field} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="student">University (student)</option>
            <option value="candidate">Admission (candidate)</option>
          </select>
        </div>
        <textarea className={field} placeholder="Description" value={form.longDescription} onChange={(e) => setForm({ ...form, longDescription: e.target.value })} />
        <button className={`${btn} w-fit`} disabled={busy}><Plus className="w-4 h-4" /> {editingCourse ? 'Update course' : 'Create course'}</button>
      </form>

      <form onSubmit={saveMaterial} className="grid gap-3 p-4 rounded-xl border bg-white dark:bg-[#12201D]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-medium">{materialForm.id ? 'Edit material' : 'Add material'}</h2>
          {materialForm.id && <button type="button" className={ghost} onClick={() => setMaterialForm({ ...blankMaterial, courseId: materialForm.courseId })}>Cancel edit</button>}
        </div>
        <select className={field} value={materialForm.courseId} onChange={(e) => setMaterialForm({ ...blankMaterial, courseId: e.target.value, type: materialForm.type })} required>
          <option value="">Select course</option>
          {realCourses.map((course) => (
            <option key={course.$id} value={course.$id}>{course.courseCode} — {course.title} ({course.role})</option>
          ))}
        </select>
        <div className="grid sm:grid-cols-2 gap-3">
          <select className={field} value={materialForm.type} onChange={(e) => setMaterialForm({ ...materialForm, type: e.target.value })}>
            <option value="youtube">YouTube</option>
            <option value="pdf">PDF</option>
            <option value="drive">Google Drive</option>
            <option value="link">Link</option>
            <option value="text">Text</option>
          </select>
          <input className={field} placeholder="Title" value={materialForm.title} onChange={(e) => setMaterialForm({ ...materialForm, title: e.target.value })} />
          <input className={field} placeholder="URL" value={materialForm.url} onChange={(e) => setMaterialForm({ ...materialForm, url: e.target.value })} />
          <input className={field} placeholder="YouTube playlist / video id" value={materialForm.youtubeId} onChange={(e) => setMaterialForm({ ...materialForm, youtubeId: e.target.value })} />
        </div>
        <button className={`${btn} w-fit`} disabled={busy}><Plus className="w-4 h-4" /> {materialForm.id ? 'Update material' : 'Add material'}</button>
        {materialForm.courseId && (
          <div className="max-h-64 overflow-y-auto space-y-2">
            {courseMaterials.map((item) => (
              <div key={item.$id} className="flex items-center justify-between gap-2 text-sm border rounded-lg px-3 py-2">
                <span className="min-w-0 truncate">{item.type}: {item.title || item.url || 'Untitled'}</span>
                <span className="flex gap-1 shrink-0">
                  <button type="button" className="p-2 cursor-pointer" onClick={() => setMaterialForm({ id: item.$id, courseId: item.courseId, type: item.type, title: item.title || '', url: item.url || '', youtubeId: item.youtubeId || '' })} aria-label="Edit material"><Pencil className="w-4 h-4" /></button>
                  <button type="button" className="p-2 text-red-600 cursor-pointer" onClick={() => removeMaterial(item.$id)} aria-label="Delete material"><Trash2 className="w-4 h-4" /></button>
                </span>
              </div>
            ))}
            {!courseMaterials.length && <p className="text-sm text-[#6B7C77]">No materials on this course yet.</p>}
          </div>
        )}
      </form>

      <div className="space-y-2">
        <h2 className="font-medium">All courses {loading ? '…' : `(${realCourses.length})`}</h2>
        <div className="max-h-[28rem] overflow-y-auto space-y-2 pr-1">
          {realCourses.map((course) => (
            <div key={course.$id} className="flex items-center justify-between gap-3 p-3 rounded-lg border bg-white dark:bg-[#12201D]">
              <div className="min-w-0">
                <div className="font-medium">{course.courseCode}: {course.title}</div>
                <div className="text-xs text-[#6B7C77]">{course.subject} · {course.role}</div>
              </div>
              <span className="flex gap-1 shrink-0">
                <button type="button" className="p-2 cursor-pointer" aria-label="Edit course" onClick={() => { setEditingCourse(course.$id); setForm({ courseCode: course.courseCode || '', title: course.title || '', subject: course.subject || 'GEN', role: course.role || 'student', longDescription: course.longDescription || '' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Pencil className="w-4 h-4" /></button>
                <button type="button" onClick={() => removeCourse(course.$id)} className="text-red-600 p-2 cursor-pointer" aria-label="Delete course"><Trash2 className="w-4 h-4" /></button>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
