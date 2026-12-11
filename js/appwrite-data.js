/**
 * Public Appwrite reads for static NoteLab pages.
 * Falls back to callers' JSON loaders when Appwrite is unreachable.
 * Appwrite Cloud query format: JSON objects (method/attribute/values).
 */
(function (global) {
  const ENDPOINT = 'https://sgp.cloud.appwrite.io/v1';
  const PROJECT = '6b1be164000c1e461f95';
  const DB = 'notelab';

  function qLimit(n) {
    return JSON.stringify({ method: 'limit', values: [n] });
  }
  function qOffset(n) {
    return JSON.stringify({ method: 'offset', values: [n] });
  }
  function qEqual(attr, value) {
    return JSON.stringify({ method: 'equal', attribute: attr, values: [value] });
  }

  async function listPage(collectionId, queries) {
    const params = new URLSearchParams();
    (queries || []).forEach((q) => params.append('queries[]', q));
    const res = await fetch(
      `${ENDPOINT}/databases/${DB}/collections/${collectionId}/documents?${params}`,
      {
        headers: {
          'X-Appwrite-Project': PROJECT,
          'Content-Type': 'application/json',
        },
      }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `Appwrite ${collectionId}: ${res.status}`);
    }
    return res.json();
  }

  async function listAll(collectionId, baseQueries) {
    const docs = [];
    let offset = 0;
    for (;;) {
      const page = await listPage(collectionId, [
        ...(baseQueries || []),
        qLimit(100),
        qOffset(offset),
      ]);
      const batch = page.documents || [];
      docs.push(...batch);
      if (!batch.length || docs.length >= (page.total || 0)) break;
      offset += 100;
    }
    return docs;
  }

  function materialFromDoc(m) {
    return {
      id: m.$id,
      type: m.type,
      title: m.title,
      url: m.url,
      youtubePlaylistId: m.youtubeId || '',
      youtubeId: m.youtubeId || '',
      content: m.content || '',
      showContributor: m.showContributor,
      contributorId: m.contributorId || '',
      status: m.status,
    };
  }

  function courseFromDoc(c, materials) {
    return {
      $id: c.$id,
      courseCode: c.courseCode,
      code: c.courseCode,
      title: c.title,
      subject: c.subject,
      role: c.role,
      longDescription: c.longDescription || '',
      published: c.published !== false,
      materials: (materials || [])
        .filter((m) => m.courseId === c.$id && (m.status === 'approved' || !m.status))
        .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
        .map(materialFromDoc),
    };
  }

  async function fetchCoursesBundle() {
    const [courses, materials] = await Promise.all([
      listAll('courses', [qEqual('published', true)]),
      listAll('materials', []),
    ]);
    const students = courses
      .filter((c) => c.role === 'student')
      .map((c) => courseFromDoc(c, materials));
    const candidates = courses
      .filter((c) => c.role === 'candidate')
      .map((c) => courseFromDoc(c, materials));
    return { students, candidates };
  }

  async function fetchCourseByCode(courseCode) {
    const page = await listPage('courses', [
      qEqual('courseCode', String(courseCode)),
      qLimit(1),
    ]);
    const course = (page.documents || [])[0];
    if (!course) return null;
    const materials = await listAll('materials', [qEqual('courseId', course.$id)]);
    return courseFromDoc(course, materials);
  }

  async function fetchSoftware() {
    const docs = await listAll('software', []);
    return docs.map((s) => ({
      id: s.legacyId || s.$id,
      name: s.name,
      category: s.category,
      description: s.description,
      keywords: s.keywords || '',
      icon: s.icon || 'fas fa-cube',
      url: s.url,
      downloadUrl: s.downloadUrl || s.url,
    }));
  }

  async function fetchUserCount() {
    const page = await listPage('profiles', [qLimit(1)]);
    return typeof page.total === 'number' ? page.total : (page.documents || []).length;
  }

  global.NoteLabData = {
    fetchCoursesBundle,
    fetchCourseByCode,
    fetchSoftware,
    fetchUserCount,
  };
})(typeof window !== 'undefined' ? window : globalThis);
