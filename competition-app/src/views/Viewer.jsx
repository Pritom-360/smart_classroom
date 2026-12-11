import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { databases, DB_ID, COLLECTIONS, ID, userPerms } from '../lib/appwrite';
import { useAuth } from '../context/AuthContext';
import { logActivity } from './StudyLibrary';

function drivePreview(url) {
  if (!url) return '';
  if (url.includes('/preview')) return url;
  const file = url.match(/\/file\/d\/([^/]+)/);
  if (file) return `https://drive.google.com/file/d/${file[1]}/preview`;
  const folder = url.match(/\/folders\/([^?/]+)/);
  if (folder) return `https://drive.google.com/embeddedfolderview?id=${folder[1]}#list`;
  return url;
}

export default function Viewer() {
  const [params] = useSearchParams();
  const materialId = params.get('material');
  const { user } = useAuth();
  const [material, setMaterial] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!materialId) return;
    databases
      .getDocument(DB_ID, COLLECTIONS.materials, materialId)
      .then((doc) => {
        setMaterial(doc);
        if (user) logActivity(user.$id, 'view_material', { materialId });
      })
      .catch((e) => setError(e.message));
  }, [materialId, user]);

  const embed = useMemo(() => {
    if (!material) return null;
    if (material.type === 'youtube' || material.type === 'youtube_playlist') {
      const id = material.youtubeId || '';
      if (!id) return null;
      if (id.includes('http')) return id;
      if (id.length === 11) return `https://www.youtube.com/embed/${id}`;
      return `https://www.youtube.com/embed/videoseries?list=${id}`;
    }
    if (material.type === 'drive' || (material.url || '').includes('drive.google.com')) {
      return drivePreview(material.url);
    }
    if (material.type === 'pdf' || (material.url || '').toLowerCase().endsWith('.pdf')) {
      return material.url;
    }
    return null;
  }, [material]);

  const save = async () => {
    if (!user || !material) return;
    await databases.createDocument(
      DB_ID,
      COLLECTIONS.saved_notes,
      ID.unique(),
      {
        userId: user.$id,
        courseId: material.courseId,
        materialId: material.$id,
        note: '',
        title: material.title || material.type,
      },
      userPerms(user.$id)
    );
    await logActivity(user.$id, 'save_material', { materialId: material.$id });
    setSaved(true);
  };

  if (error) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <p className="text-red-600">{error}</p>
        <Link to="/library">Back</Link>
      </div>
    );
  }

  if (!materialId) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10 space-y-3">
        <p>This button has no file attached yet.</p>
        <Link to="/courses" className="text-[#0F766E]">Back to courses</Link>
      </div>
    );
  }

  if (!material) {
    return <div className="p-10 text-center text-sm">Loading sandbox…</div>;
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">{material.title || 'Study sandbox'}</h1>
          <p className="text-sm text-[#6B7C77]">{material.type}</p>
        </div>
        <div className="flex gap-2">
          {user && (
            <button
              type="button"
              onClick={save}
              className="px-3 py-2 rounded-lg border text-sm"
              disabled={saved}
            >
              {saved ? 'Saved' : 'Save'}
            </button>
          )}
          {material.url && (
            <a
              href={material.url}
              target="_blank"
              rel="noreferrer"
              className="px-3 py-2 rounded-lg border text-sm"
            >
              Open externally
            </a>
          )}
          <Link to="/library" className="px-3 py-2 rounded-lg text-sm text-[#0F766E]">
            Library
          </Link>
        </div>
      </div>

      {embed ? (
        <div className="w-full aspect-video rounded-xl overflow-hidden border bg-black/5">
          <iframe title="sandbox" src={embed} className="w-full h-full" allowFullScreen />
        </div>
      ) : (
        <div className="p-4 border rounded-xl space-y-2">
          <p className="text-sm">This resource cannot be embedded. Open it in a new tab:</p>
          <a className="text-[#0F766E] break-all" href={material.url} target="_blank" rel="noreferrer">
            {material.url}
          </a>
        </div>
      )}

      {(material.type === 'drive' || (material.url || '').includes('drive.google.com')) && (
        <p className="text-xs text-[#6B7C77]">
          If the Drive preview is blank, the file sharing setting may block embeds. Use Open
          externally above.
        </p>
      )}
    </div>
  );
}
