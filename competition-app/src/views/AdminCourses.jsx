import React, { useEffect, useMemo, useState } from 'react';
import { databases, DB_ID, COLLECTIONS, ID, Query, publicPerms, listAll } from '../lib/appwrite';
import AdminDrawer from '../components/AdminDrawer';
import SortableList from '../components/SortableList';
import LoadGate, { PageBar } from '../components/LoadGate';

const CATALOG = '__SUBJECTS__';
const STARTER = ['CSE', 'EEE', 'MATH', 'PHY', 'CHEM', 'ENG', 'BBA', 'GEN'];
const PAGE = 8;
const field = 'w-full h-10 rounded-lg border border-[#0F1C1A]/15 px-3 bg-transparent';

const blankCourse = { courseCode: '', title: '', subject: 'CSE', role: 'student', longDescription: '', published: true };
const blankMaterial = { id: '', courseId: '', type: 'pdf', title: '', url: '', youtubeId: '', status: 'approved' };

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
  const [query, setQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [courseDraft, setCourseDraft] = useState(null);
  const [editingId, setEditingId] = useState('');
  const [materialCourse, setMaterialCourse] = useState(null);
  const [materialDraft, setMaterialDraft] = useState(null);
  const [newSubject, setNewSubject] = useState('');
  const [mergeFrom, setMergeFrom] = useState('');
  const [mergeTo, setMergeTo] = useState('');

  const realCourses = courses.filter((course) => course.courseCode !== CATALOG);
  const subjects = useMemo(() => {
    const fromCourses = realCourses.map((course) => course.subject).filter(Boolean);
    const base = extras.length ? extras : STARTER;
    return [...new Set([...base, ...fromCourses])];
  }, [realCourses, extras]);

  const filtered = realCourses.filter((course) => {
    const hay = `${course.courseCode} ${course.title}`.toLowerCase();
    if (query && !hay.includes(query.toLowerCase())) return false;
    if (subjectFilter !== 'all' && course.subject !== subjectFilter) return false;
    if (statusFilter === 'published' && course.published === false) return false;
    if (statusFilter === 'hidden' && course.published !== false) return false;
    if (statusFilter === 'candidate' && course.role !== 'candidate') return false;
    return true;
  }).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const visible = filtered.slice((page - 1) * PAGE, page * PAGE);
  const courseMaterials = materials
    .filter((item) => item.courseId === materialCourse?.$id)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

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

  const run = async (fn, ok) => {
    setBusy(true);
    setMsg('');
    try {
      await fn();
      setMsg(ok);
      await load();
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  const saveCourse = () => run(async () => {
    const payload = {
      courseCode: courseDraft.courseCode.trim().toUpperCase(),
      title: courseDraft.title.trim(),
      subject: courseDraft.subject.trim() || 'GEN',
      role: courseDraft.role === 'candidate' ? 'candidate' : 'student',
      longDescription: courseDraft.longDescription || '',
      published: courseDraft.published !== false,
    };
    if (editingId) await databases.updateDocument(DB_ID, COLLECTIONS.courses, editingId, payload);
    else await databases.createDocument(DB_ID, COLLECTIONS.courses, ID.unique(), { ...payload, sortOrder: realCourses.length + 1 }, publicPerms());
    setCourseDraft(null);
    setEditingId('');
  }, editingId ? 'Course updated' : 'Course created');

  const saveMaterial = () => run(async () => {
    let type = materialDraft.type;
    if (type === 'pdf' && String(materialDraft.url || '').includes('drive.google.com')) type = 'drive';
    const payload = {
      courseId: materialCourse.$id,
      type,
      title: materialDraft.title,
      url: materialDraft.url,
      youtubeId: materialDraft.youtubeId,
      content: '',
      sortOrder: materialDraft.sortOrder || courseMaterials.length + 1,
      contributorId: '',
      showContributor: false,
      status: materialDraft.status === 'hidden' ? 'hidden' : 'approved',
    };
    if (materialDraft.id) await databases.updateDocument(DB_ID, COLLECTIONS.materials, materialDraft.id, payload);
    else await databases.createDocument(DB_ID, COLLECTIONS.materials, ID.unique(), payload, publicPerms());
    setMaterialDraft(null);
  }, 'Material saved');

  return (
    <div className="space-y-6">
      <LoadGate active={loading || busy} label={busy ? 'Saving' : 'Loading notes'} />
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl">Notes & subjects</h1>
          <p className="text-sm text-[#4A5C58]">Search, publish, reorder, and edit university notes.</p>
        </div>
        <button type="button" className="h-10 px-4 rounded-lg bg-[#0F766E] text-white" onClick={() => { setEditingId(''); setCourseDraft({ ...blankCourse, subject: subjects[0] || 'CSE' }); }}>New course</button>
      </div>
      {msg && <p className="text-sm rounded-lg border px-3 py-2">{msg}</p>}

      <section className="rounded-2xl border border-[#0F1C1A]/10 bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-3">
        <h2 className="font-medium">Subjects</h2>
        <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); const name = newSubject.trim(); if (!name) return; run(() => saveExtras([...subjects, name]), `Subject ${name} added`).then(() => setNewSubject('')); }}>
          <input className={`${field} max-w-xs`} placeholder="New subject" value={newSubject} onChange={(event) => setNewSubject(event.target.value)} />
          <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Add</button>
        </form>
        <form className="flex flex-wrap gap-2" onSubmit={(event) => {
          event.preventDefault();
          if (!mergeFrom || !mergeTo || mergeFrom === mergeTo) return;
          run(async () => {
            const targets = realCourses.filter((course) => course.subject === mergeFrom);
            for (const course of targets) await databases.updateDocument(DB_ID, COLLECTIONS.courses, course.$id, { subject: mergeTo });
            await saveExtras(subjects.filter((item) => item !== mergeFrom).map((item) => (item === mergeFrom ? mergeTo : item)));
            setMergeFrom('');
            setMergeTo('');
          }, `Merged ${mergeFrom} into ${mergeTo}`);
        }}>
          <select className={field} value={mergeFrom} onChange={(event) => setMergeFrom(event.target.value)}>
            <option value="">Merge this subject</option>
            {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <select className={field} value={mergeTo} onChange={(event) => setMergeTo(event.target.value)}>
            <option value="">Into</option>
            {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <button className="h-10 px-4 rounded-lg border">Merge duplicate</button>
        </form>
        <SortableList
          items={subjects}
          getId={(item) => item}
          onReorder={(next) => run(() => saveExtras(next), 'Order saved')}
          renderItem={(item) => (
            <div className="rounded-xl border px-3 py-2 flex justify-between gap-2 text-sm">
              <span>{item} · {realCourses.filter((course) => course.subject === item).length} courses</span>
              <button type="button" className="text-[#DC2626]" onClick={() => {
                const used = realCourses.filter((course) => course.subject === item).length;
                if (used) { setMsg(`${item} is used by ${used} courses. Merge or edit those courses first.`); return; }
                if (window.confirm(`Remove ${item}?`)) run(() => saveExtras(subjects.filter((name) => name !== item)), `Removed ${item}`);
              }}>Remove</button>
            </div>
          )}
        />
      </section>

      <div className="flex flex-wrap gap-2">
        <input className={`${field} max-w-xs`} placeholder="Search code or title" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
        <select className={`${field} max-w-[10rem]`} value={subjectFilter} onChange={(event) => { setSubjectFilter(event.target.value); setPage(1); }}>
          <option value="all">All subjects</option>
          {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select className={`${field} max-w-[12rem]`} value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}>
          <option value="all">All statuses</option>
          <option value="published">Published</option>
          <option value="hidden">Hidden</option>
          <option value="candidate">Legacy candidate</option>
        </select>
      </div>

      <SortableList
        items={visible}
        getId={(item) => item.$id}
        onReorder={(next) => run(async () => {
          for (let index = 0; index < next.length; index++) {
            await databases.updateDocument(DB_ID, COLLECTIONS.courses, next[index].$id, { sortOrder: (page - 1) * PAGE + index + 1 });
          }
        }, 'Order saved')}
        renderItem={(course) => (
          <div className="rounded-xl border border-[#0F1C1A]/10 bg-[#FFFFFF] dark:bg-[#12201D] p-3 flex flex-wrap justify-between gap-3">
            <div>
              <p className="font-medium">{course.courseCode} · {course.title}</p>
              <p className="text-xs text-[#6B7C77]">{course.subject} · {course.published === false ? 'Hidden' : 'Published'} · {materials.filter((item) => item.courseId === course.$id).length} materials{course.role === 'candidate' ? ' · legacy candidate' : ''}</p>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              <button type="button" className="underline" onClick={() => run(() => databases.updateDocument(DB_ID, COLLECTIONS.courses, course.$id, { published: course.published === false }), course.published === false ? 'Published' : 'Unpublished')}>{course.published === false ? 'Publish' : 'Unpublish'}</button>
              <button type="button" className="underline" onClick={() => { setEditingId(course.$id); setCourseDraft({ courseCode: course.courseCode || '', title: course.title || '', subject: course.subject || 'GEN', role: course.role || 'student', longDescription: course.longDescription || '', published: course.published !== false }); }}>Edit</button>
              <button type="button" className="underline" onClick={() => setMaterialCourse(course)}>Materials</button>
              <button type="button" className="text-[#DC2626]" onClick={() => { if (window.confirm('Delete this course and its materials?')) run(async () => { for (const item of materials.filter((row) => row.courseId === course.$id)) await databases.deleteDocument(DB_ID, COLLECTIONS.materials, item.$id); await databases.deleteDocument(DB_ID, COLLECTIONS.courses, course.$id); }, 'Course deleted'); }}>Delete</button>
            </div>
          </div>
        )}
      />
      <PageBar page={page} pages={pages} onPage={setPage} />

      <AdminDrawer open={Boolean(courseDraft)} title={editingId ? 'Edit course' : 'New course'} dirty onClose={() => { setCourseDraft(null); setEditingId(''); }} saving={busy} onSave={saveCourse}>
        {courseDraft && (
          <>
            <input className={field} placeholder="CSE103" value={courseDraft.courseCode} onChange={(event) => setCourseDraft({ ...courseDraft, courseCode: event.target.value })} />
            <input className={field} placeholder="Title" value={courseDraft.title} onChange={(event) => setCourseDraft({ ...courseDraft, title: event.target.value })} />
            <select className={field} value={courseDraft.subject} onChange={(event) => setCourseDraft({ ...courseDraft, subject: event.target.value })}>
              {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <label className="flex gap-2 text-sm"><input type="checkbox" checked={courseDraft.published !== false} onChange={(event) => setCourseDraft({ ...courseDraft, published: event.target.checked })} /> Published</label>
            <textarea className="w-full min-h-28 rounded-lg border p-3 bg-transparent" placeholder="Description" value={courseDraft.longDescription} onChange={(event) => setCourseDraft({ ...courseDraft, longDescription: event.target.value })} />
          </>
        )}
      </AdminDrawer>

      <AdminDrawer open={Boolean(materialCourse)} title={materialCourse ? `Materials · ${materialCourse.courseCode}` : 'Materials'} onClose={() => { setMaterialCourse(null); setMaterialDraft(null); }}>
        <button type="button" className="h-10 px-4 rounded-lg bg-[#0F766E] text-white" onClick={() => setMaterialDraft({ ...blankMaterial, courseId: materialCourse.$id })}>Add material</button>
        <SortableList
          items={courseMaterials}
          getId={(item) => item.$id}
          onReorder={(next) => run(async () => {
            for (let index = 0; index < next.length; index++) {
              await databases.updateDocument(DB_ID, COLLECTIONS.materials, next[index].$id, { sortOrder: index + 1 });
            }
          }, 'Order saved')}
          renderItem={(item) => (
            <div className="rounded-lg border px-3 py-2 flex justify-between gap-2 text-sm">
              <span>{item.type}: {item.title || 'Untitled'} · {item.status || 'approved'}</span>
              <span className="flex gap-2">
                <button type="button" className="underline" onClick={() => setMaterialDraft({ id: item.$id, courseId: item.courseId, type: item.type, title: item.title || '', url: item.url || '', youtubeId: item.youtubeId || '', status: item.status || 'approved', sortOrder: item.sortOrder })}>Edit</button>
                <button type="button" className="underline" onClick={() => run(() => databases.updateDocument(DB_ID, COLLECTIONS.materials, item.$id, { status: item.status === 'hidden' ? 'approved' : 'hidden' }), 'Material status updated')}>{item.status === 'hidden' ? 'Show' : 'Hide'}</button>
                <button type="button" className="text-[#DC2626]" onClick={() => { if (window.confirm('Delete this material?')) run(() => databases.deleteDocument(DB_ID, COLLECTIONS.materials, item.$id), 'Material deleted'); }}>Delete</button>
              </span>
            </div>
          )}
        />
      </AdminDrawer>

      <AdminDrawer open={Boolean(materialDraft)} title={materialDraft?.id ? 'Edit material' : 'New material'} dirty onClose={() => setMaterialDraft(null)} saving={busy} onSave={saveMaterial}>
        {materialDraft && (
          <>
            <select className={field} value={materialDraft.type} onChange={(event) => setMaterialDraft({ ...materialDraft, type: event.target.value })}>
              <option value="youtube">YouTube</option>
              <option value="pdf">PDF</option>
              <option value="drive">Google Drive</option>
              <option value="link">Link</option>
              <option value="text">Text</option>
            </select>
            <input className={field} placeholder="Title" value={materialDraft.title} onChange={(event) => setMaterialDraft({ ...materialDraft, title: event.target.value })} />
            <input className={field} placeholder="URL" value={materialDraft.url} onChange={(event) => setMaterialDraft({ ...materialDraft, url: event.target.value })} />
            <input className={field} placeholder="YouTube id" value={materialDraft.youtubeId} onChange={(event) => setMaterialDraft({ ...materialDraft, youtubeId: event.target.value })} />
          </>
        )}
      </AdminDrawer>
    </div>
  );
}
