import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { databases, DB_ID, COLLECTIONS, ID, Query, publicPerms, listAll } from '../lib/appwrite';
import SortableList from '../components/SortableList';
import LoadGate from '../components/LoadGate';
import {
  AdminBadge,
  AdminBreadcrumb,
  AdminDrawer,
  AdminEmpty,
  AdminNotice,
  AdminPage,
  AdminRow,
  AdminToggle,
  adminDanger,
  adminField,
  adminGhost,
  adminPrimary,
} from '../components/AdminKit';

const CATALOG = '__SUBJECTS__';
const STARTER = ['CSE', 'EEE', 'Physics', 'Chemistry', 'Mathematics', 'English', 'BBA', 'GEN'];
const SUBJECT_ALIAS = {
  PHY: 'Physics',
  CHEM: 'Chemistry',
  MATH: 'Mathematics',
  ENG: 'English',
  CSE: 'CSE',
};
const blankCourse = { courseCode: '', title: '', subject: 'CSE', role: 'student', longDescription: '', published: true };
const blankMaterial = { id: '', courseId: '', type: 'pdf', title: '', url: '', youtubeId: '', content: '', status: 'approved' };

function namesFrom(text) {
  return [...new Set(String(text || '').split('\n').map((item) => item.trim()).filter(Boolean))];
}

function canonicalSubject(name) {
  const value = String(name || '').trim();
  return SUBJECT_ALIAS[value] || SUBJECT_ALIAS[value.toUpperCase()] || value;
}

function uniqueSubjects(list) {
  return [...new Set(list.map(canonicalSubject).filter(Boolean))];
}

export default function AdminCourses() {
  const { subject: subjectParam, courseId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const rawSubject = subjectParam ? decodeURIComponent(subjectParam) : '';
  const subject = canonicalSubject(rawSubject);
  const allCourses = location.pathname.endsWith('/courses/all');

  const [courses, setCourses] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [extras, setExtras] = useState([]);
  const [catalogId, setCatalogId] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [courseDraft, setCourseDraft] = useState(null);
  const [editingId, setEditingId] = useState('');
  const [materialDraft, setMaterialDraft] = useState(null);
  const [subjectDraft, setSubjectDraft] = useState(null);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeFrom, setMergeFrom] = useState('');
  const [mergeTo, setMergeTo] = useState('');
  const [newSubject, setNewSubject] = useState('');

  const realCourses = courses.filter((course) => course.courseCode !== CATALOG);
  const subjects = useMemo(() => {
    const fromCourses = realCourses.map((course) => course.subject).filter(Boolean);
    const base = extras.length ? extras : STARTER;
    return uniqueSubjects([...base, ...fromCourses]);
  }, [realCourses, extras]);

  const activeCourse = realCourses.find((course) => course.$id === courseId) || null;
  const courseMaterials = materials
    .filter((item) => item.courseId === courseId)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  const visibleCourses = realCourses.filter((course) => {
    const hay = `${course.courseCode} ${course.title}`.toLowerCase();
    if (query && !hay.includes(query.toLowerCase())) return false;
    if (subject && canonicalSubject(course.subject) !== subject) return false;
    if (allCourses && subjectFilter !== 'all' && canonicalSubject(course.subject) !== subjectFilter) return false;
    if (statusFilter === 'published' && course.published === false) return false;
    if (statusFilter === 'hidden' && course.published !== false) return false;
    return true;
  }).sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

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
      setExtras(uniqueSubjects(namesFrom(catalog?.longDescription)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (rawSubject && rawSubject !== subject) {
      navigate(`/admin/courses/s/${encodeURIComponent(subject)}${courseId ? `/${courseId}` : ''}`, { replace: true });
    }
  }, [rawSubject, subject, courseId, navigate]);

  const saveExtras = async (list) => {
    const data = {
      courseCode: CATALOG,
      title: 'Subject catalog',
      subject: 'GEN',
      role: 'student',
      longDescription: uniqueSubjects(list).join('\n'),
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
      subject: canonicalSubject(courseDraft.subject.trim() || subject || 'GEN'),
      role: 'student',
      longDescription: courseDraft.longDescription || '',
      published: courseDraft.published !== false,
    };
    if (!payload.courseCode || !payload.title) throw new Error('Course code and title are required');
    if (editingId) await databases.updateDocument(DB_ID, COLLECTIONS.courses, editingId, payload);
    else await databases.createDocument(DB_ID, COLLECTIONS.courses, ID.unique(), { ...payload, sortOrder: realCourses.length + 1 }, publicPerms());
    setCourseDraft(null);
    setEditingId('');
  }, editingId ? 'Course updated' : 'Course created');

  const saveMaterial = () => run(async () => {
    let type = materialDraft.type;
    if (type === 'pdf' && String(materialDraft.url || '').includes('drive.google.com')) type = 'drive';
    const payload = {
      courseId: activeCourse.$id,
      type,
      title: materialDraft.title,
      url: materialDraft.url,
      youtubeId: materialDraft.youtubeId,
      content: materialDraft.content || '',
      sortOrder: materialDraft.sortOrder || courseMaterials.length + 1,
      contributorId: '',
      showContributor: false,
      status: materialDraft.status === 'hidden' ? 'hidden' : 'approved',
    };
    if (materialDraft.id) await databases.updateDocument(DB_ID, COLLECTIONS.materials, materialDraft.id, payload);
    else await databases.createDocument(DB_ID, COLLECTIONS.materials, ID.unique(), payload, publicPerms());
    setMaterialDraft(null);
  }, 'Material saved');

  const crumbs = courseId
    ? [
        { label: 'Subjects', to: '/admin/courses' },
        { label: activeCourse?.subject || subject, to: `/admin/courses/s/${encodeURIComponent(activeCourse?.subject || subject)}` },
        { label: activeCourse?.courseCode || 'Course' },
      ]
    : subject
      ? [{ label: 'Subjects', to: '/admin/courses' }, { label: subject }]
      : allCourses
        ? [{ label: 'Subjects', to: '/admin/courses' }, { label: 'All courses' }]
        : [{ label: 'Subjects' }];

  return (
    <AdminPage
      title={courseId ? (activeCourse ? `${activeCourse.courseCode} materials` : 'Materials') : subject ? `${subject} courses` : allCourses ? 'All courses' : 'Notes & Subjects'}
      hint={courseId ? 'Add, reorder, publish, or hide notes inside this course.' : subject ? `Only ${subject} courses live here. The subject is already selected when you add one.` : 'Open a subject to manage its courses, then open a course to manage notes.'}
      actions={!courseId && !subject && !allCourses ? (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={adminGhost} onClick={() => navigate('/admin/courses/all')}>All courses</button>
          <button type="button" className={adminGhost} onClick={() => setMergeOpen(true)}>Merge duplicate</button>
          <button type="button" className={adminPrimary} onClick={() => setSubjectDraft({ name: '', original: '' })}>+ Add Subject</button>
        </div>
      ) : courseId ? (
        <button type="button" className={adminPrimary} onClick={() => setMaterialDraft({ ...blankMaterial, courseId })}>+ Add Note / Video / PDF / Link</button>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={adminGhost} onClick={() => navigate('/admin/courses')}>Subjects</button>
          <button type="button" className={adminPrimary} onClick={() => { setEditingId(''); setCourseDraft({ ...blankCourse, subject: subject || subjects[0] || 'CSE' }); }}>+ Add Course{subject ? ` to ${subject}` : ''}</button>
        </div>
      )}
    >
      <LoadGate active={loading || busy} label={busy ? 'Saving' : 'Loading notes'} />
      <AdminBreadcrumb items={crumbs} />
      {msg && <AdminNotice>{msg}</AdminNotice>}

      {!subject && !allCourses && !courseId && (
        <SortableList
          items={subjects}
          getId={(item) => item}
          onReorder={(next) => run(() => saveExtras(next), 'Subject order saved')}
          renderItem={(item) => {
            const inSubject = realCourses.filter((course) => canonicalSubject(course.subject) === item);
            const university = inSubject.filter((course) => course.role !== 'candidate').length;
            const admission = inSubject.filter((course) => course.role === 'candidate').length;
            const count = inSubject.length;
            return (
              <AdminRow>
                <button type="button" className="text-left min-w-0" onClick={() => navigate(`/admin/courses/s/${encodeURIComponent(item)}`)}>
                  <p className="font-medium">{item}</p>
                  <p className="text-xs text-[#6B7C77]">
                    {university} university course{university === 1 ? '' : 's'}
                    {admission ? ` · ${admission} admission hidden` : ''}
                  </p>
                </button>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={adminGhost} onClick={() => navigate(`/admin/courses/s/${encodeURIComponent(item)}`)}>Open</button>
                  <button type="button" className={adminGhost} onClick={() => setSubjectDraft({ name: item, original: item })}>Rename / Edit</button>
                  <button type="button" className={adminDanger} onClick={() => {
                    if (count) { setMsg(`${item} still has ${count} courses. Merge or move those courses first.`); return; }
                    if (window.confirm(`Delete unused subject ${item}?`)) run(() => saveExtras(subjects.filter((name) => name !== item)), `Removed ${item}`);
                  }}>Delete</button>
                </div>
              </AdminRow>
            );
          }}
        />
      )}

      {(subject || allCourses) && !courseId && (
        <>
          <div className="flex flex-wrap gap-2">
            <input className={`${adminField} max-w-xs`} placeholder="Search code or title" value={query} onChange={(event) => setQuery(event.target.value)} />
            {allCourses && (
              <select className={`${adminField} max-w-[10rem]`} value={subjectFilter} onChange={(event) => setSubjectFilter(event.target.value)}>
                <option value="all">All subjects</option>
                {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            )}
            <select className={`${adminField} max-w-[10rem]`} value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
              <option value="all">All statuses</option>
              <option value="published">Published</option>
              <option value="hidden">Hidden</option>
            </select>
          </div>
          <SortableList
            items={visibleCourses}
            getId={(item) => item.$id}
            onReorder={(next) => run(async () => {
              for (let index = 0; index < next.length; index++) {
                await databases.updateDocument(DB_ID, COLLECTIONS.courses, next[index].$id, { sortOrder: index + 1 });
              }
            }, 'Course order saved')}
            renderItem={(course) => (
              <AdminRow>
                <div className="min-w-0">
                  <p className="font-medium">{course.courseCode} · {course.title}</p>
                  <p className="text-xs text-[#6B7C77] mt-1 flex flex-wrap gap-2 items-center">
                    <AdminBadge>{canonicalSubject(course.subject)}</AdminBadge>
                    {course.role === 'candidate' && <AdminBadge tone="amber">Admission</AdminBadge>}
                    <span>{materials.filter((item) => item.courseId === course.$id).length} materials</span>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <AdminToggle checked={course.published !== false} onChange={() => run(() => databases.updateDocument(DB_ID, COLLECTIONS.courses, course.$id, { published: course.published === false }), course.published === false ? 'Published' : 'Unpublished')} label={course.published === false ? 'Hidden' : 'Published'} />
                  <button type="button" className={adminGhost} onClick={() => { setEditingId(course.$id); setCourseDraft({ courseCode: course.courseCode || '', title: course.title || '', subject: canonicalSubject(course.subject) || 'GEN', role: course.role || 'student', longDescription: course.longDescription || '', published: course.published !== false }); }}>Edit Course</button>
                  <button type="button" className={adminPrimary} onClick={() => navigate(`/admin/courses/s/${encodeURIComponent(course.subject || subject || 'GEN')}/${course.$id}`)}>Open Notes</button>
                  <button type="button" className={adminDanger} onClick={() => { if (window.confirm('Delete this course and its materials?')) run(async () => { for (const item of materials.filter((row) => row.courseId === course.$id)) await databases.deleteDocument(DB_ID, COLLECTIONS.materials, item.$id); await databases.deleteDocument(DB_ID, COLLECTIONS.courses, course.$id); }, 'Course deleted'); }}>Delete</button>
                </div>
              </AdminRow>
            )}
          />
          {!visibleCourses.length && <AdminEmpty>No courses in this view yet.</AdminEmpty>}
        </>
      )}

      {courseId && (
        <>
          {!activeCourse && !loading && <AdminEmpty>That course is no longer in the catalog.</AdminEmpty>}
          {activeCourse && (
            <SortableList
              items={courseMaterials}
              getId={(item) => item.$id}
              onReorder={(next) => run(async () => {
                for (let index = 0; index < next.length; index++) {
                  await databases.updateDocument(DB_ID, COLLECTIONS.materials, next[index].$id, { sortOrder: index + 1 });
                }
              }, 'Material order saved')}
              renderItem={(item) => (
                <AdminRow>
                  <div className="min-w-0">
                    <p className="font-medium">{item.title || 'Untitled'}</p>
                    <p className="text-xs text-[#6B7C77] mt-1 flex flex-wrap gap-2 items-center">
                      <AdminBadge tone="teal">{item.type}</AdminBadge>
                      <span>{item.status === 'hidden' ? 'Hidden' : 'Published'}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <AdminToggle checked={item.status !== 'hidden'} onChange={() => run(() => databases.updateDocument(DB_ID, COLLECTIONS.materials, item.$id, { status: item.status === 'hidden' ? 'approved' : 'hidden' }), 'Material status updated')} label={item.status === 'hidden' ? 'Hidden' : 'Live'} />
                    <button type="button" className={adminGhost} onClick={() => setMaterialDraft({ id: item.$id, courseId: item.courseId, type: item.type, title: item.title || '', url: item.url || '', youtubeId: item.youtubeId || '', content: item.content || '', status: item.status || 'approved', sortOrder: item.sortOrder })}>Edit</button>
                    <button type="button" className={adminDanger} onClick={() => { if (window.confirm('Delete this material?')) run(() => databases.deleteDocument(DB_ID, COLLECTIONS.materials, item.$id), 'Material deleted'); }}>Delete</button>
                  </div>
                </AdminRow>
              )}
            />
          )}
          {activeCourse && !courseMaterials.length && <AdminEmpty>No notes yet. Add the first material for {activeCourse.courseCode}.</AdminEmpty>}
        </>
      )}

      <AdminDrawer open={Boolean(subjectDraft)} title={subjectDraft?.original ? 'Rename subject' : 'Add subject'} dirty onClose={() => setSubjectDraft(null)} saving={busy} onSave={() => {
        const name = subjectDraft.name.trim();
        if (!name) return;
        if (subjectDraft.original) {
          run(async () => {
            const targets = realCourses.filter((course) => canonicalSubject(course.subject) === canonicalSubject(subjectDraft.original));
            for (const course of targets) await databases.updateDocument(DB_ID, COLLECTIONS.courses, course.$id, { subject: canonicalSubject(name) });
            await saveExtras(subjects.map((item) => (item === subjectDraft.original ? canonicalSubject(name) : item)));
            setSubjectDraft(null);
            if (subject === subjectDraft.original) navigate(`/admin/courses/s/${encodeURIComponent(name)}`);
          }, `Renamed to ${name}`);
        } else {
          run(() => saveExtras([...subjects, name]), `Subject ${name} added`).then(() => setSubjectDraft(null));
        }
      }}>
        {subjectDraft && <input className={adminField} placeholder="CSE" value={subjectDraft.name} onChange={(event) => setSubjectDraft({ ...subjectDraft, name: event.target.value })} />}
      </AdminDrawer>

      <AdminDrawer open={mergeOpen} title="Merge duplicate subject" onClose={() => setMergeOpen(false)} saving={busy} onSave={() => {
        if (!mergeFrom || !mergeTo || mergeFrom === mergeTo) return;
        run(async () => {
          const targets = realCourses.filter((course) => canonicalSubject(course.subject) === mergeFrom);
          for (const course of targets) await databases.updateDocument(DB_ID, COLLECTIONS.courses, course.$id, { subject: mergeTo });
          await saveExtras(subjects.filter((item) => item !== mergeFrom));
          setMergeFrom('');
          setMergeTo('');
          setMergeOpen(false);
        }, `Merged ${mergeFrom} into ${mergeTo}`);
      }}>
        <select className={adminField} value={mergeFrom} onChange={(event) => setMergeFrom(event.target.value)}>
          <option value="">Merge this subject</option>
          {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <select className={adminField} value={mergeTo} onChange={(event) => setMergeTo(event.target.value)}>
          <option value="">Into this subject</option>
          {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
      </AdminDrawer>

      <AdminDrawer open={Boolean(courseDraft)} title={editingId ? 'Edit course' : `Add course${subject ? ` to ${subject}` : ''}`} dirty onClose={() => { setCourseDraft(null); setEditingId(''); }} saving={busy} onSave={saveCourse}>
        {courseDraft && (
          <>
            <input className={adminField} placeholder="CSE103" value={courseDraft.courseCode} onChange={(event) => setCourseDraft({ ...courseDraft, courseCode: event.target.value })} />
            <input className={adminField} placeholder="Title" value={courseDraft.title} onChange={(event) => setCourseDraft({ ...courseDraft, title: event.target.value })} />
            <select className={adminField} value={courseDraft.subject} onChange={(event) => setCourseDraft({ ...courseDraft, subject: event.target.value })}>
              {subjects.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
            <AdminToggle checked={courseDraft.published !== false} onChange={(value) => setCourseDraft({ ...courseDraft, published: value })} label="Published" />
            <textarea className="w-full min-h-28 rounded-lg border border-[#0F1C1A]/8 dark:border-white/10 p-3 bg-transparent" placeholder="Description" value={courseDraft.longDescription} onChange={(event) => setCourseDraft({ ...courseDraft, longDescription: event.target.value })} />
          </>
        )}
      </AdminDrawer>

      <AdminDrawer open={Boolean(materialDraft)} title={materialDraft?.id ? 'Edit material' : `Add material to ${activeCourse?.courseCode || 'course'}`} dirty onClose={() => setMaterialDraft(null)} saving={busy} onSave={saveMaterial}>
        {materialDraft && (
          <>
            <select className={adminField} value={materialDraft.type} onChange={(event) => setMaterialDraft({ ...materialDraft, type: event.target.value })}>
              <option value="text">Note</option>
              <option value="youtube">Video</option>
              <option value="pdf">PDF</option>
              <option value="drive">Google Drive</option>
              <option value="link">Link</option>
            </select>
            <input className={adminField} placeholder="Title" value={materialDraft.title} onChange={(event) => setMaterialDraft({ ...materialDraft, title: event.target.value })} />
            <input className={adminField} placeholder="URL" value={materialDraft.url} onChange={(event) => setMaterialDraft({ ...materialDraft, url: event.target.value })} />
            <input className={adminField} placeholder="YouTube id" value={materialDraft.youtubeId} onChange={(event) => setMaterialDraft({ ...materialDraft, youtubeId: event.target.value })} />
            {materialDraft.type === 'text' && <textarea className="w-full min-h-28 rounded-lg border border-[#0F1C1A]/8 dark:border-white/10 p-3 bg-transparent" placeholder="Note text" value={materialDraft.content} onChange={(event) => setMaterialDraft({ ...materialDraft, content: event.target.value })} />}
            <AdminToggle checked={materialDraft.status !== 'hidden'} onChange={(value) => setMaterialDraft({ ...materialDraft, status: value ? 'approved' : 'hidden' })} label="Published" />
          </>
        )}
      </AdminDrawer>
    </AdminPage>
  );
}
