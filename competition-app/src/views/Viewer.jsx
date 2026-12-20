import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { databases, DB_ID, COLLECTIONS, ID, userPerms } from '../lib/appwrite';
import { useAuth } from '../context/AuthContext';
import { logActivity } from './StudyLibrary';

const MODES = [
  ['normal', 'Normal'],
  ['eye', 'Eye Saver'],
  ['night', 'Night Mode'],
  ['focus', 'B&W Focus'],
];

function drivePreview(url) {
  if (!url) return '';
  if (url.includes('/preview')) return url;
  const file = url.match(/\/file\/d\/([^/]+)/);
  if (file) return `https://drive.google.com/file/d/${file[1]}/preview`;
  const folder = url.match(/\/folders\/([^?/]+)/);
  if (folder) return `https://drive.google.com/embeddedfolderview?id=${folder[1]}#list`;
  return url;
}

function readPref(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

export default function Viewer() {
  const [params] = useSearchParams();
  const materialId = params.get('material');
  const { user } = useAuth();
  const stageRef = useRef(null);
  const [material, setMaterial] = useState(null);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [mode, setMode] = useState(() => readPref('srl-reader-mode', 'normal'));
  const [brightness, setBrightness] = useState(() => Number(readPref('srl-reader-brightness', '100')));
  const [contrast, setContrast] = useState(() => Number(readPref('srl-reader-contrast', '100')));
  const [zoom, setZoom] = useState(() => Number(readPref('srl-reader-zoom', '100')));
  const [fullscreen, setFullscreen] = useState(false);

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

  useEffect(() => {
    localStorage.setItem('srl-reader-mode', mode);
    localStorage.setItem('srl-reader-brightness', String(brightness));
    localStorage.setItem('srl-reader-contrast', String(contrast));
    localStorage.setItem('srl-reader-zoom', String(zoom));
  }, [mode, brightness, contrast, zoom]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      setFullscreen(false);
    };
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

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
    return material.url || null;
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

  const toggleFullscreen = async () => {
    const node = stageRef.current;
    if (!node) return;
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
      setFullscreen(false);
      return;
    }
    try {
      await node.requestFullscreen();
      setFullscreen(true);
    } catch {
      setFullscreen((value) => !value);
    }
  };

  const filter = [
    mode === 'eye' ? 'sepia(0.38) saturate(0.82)' : '',
    mode === 'night' ? 'invert(1) hue-rotate(180deg)' : '',
    mode === 'focus' ? 'grayscale(1) contrast(1.12)' : '',
    `brightness(${brightness / 100})`,
    `contrast(${contrast / 100})`,
  ].filter(Boolean).join(' ');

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
    return <div className="p-10 text-center text-sm">Loading reader…</div>;
  }

  return (
    <div ref={stageRef} className={`${fullscreen ? 'fixed inset-0 z-[90]' : 'min-h-screen'} flex flex-col ${mode === 'night' ? 'bg-[#111111] text-[#EDEDED]' : mode === 'eye' ? 'bg-[#F4EBD8] text-[#3F3426]' : 'bg-[#F3F7F6] dark:bg-[#0B1614]'}`}>
      <div className="sticky top-0 z-20 border-b border-[#0F1C1A]/10 bg-[#FFFFFF]/95 dark:bg-[#12201D]/95 backdrop-blur-md">
        <div className="px-3 sm:px-4 py-2 flex flex-wrap items-center gap-2">
          <Link to={material.courseId ? '/library' : '/courses'} className="h-8 px-3 rounded-lg border text-sm inline-flex items-center">Back to Course</Link>
          <h1 className="min-w-0 flex-1 truncate text-sm sm:text-base font-medium">{material.title || 'Study reader'}</h1>
          {user && (
            <button type="button" onClick={save} disabled={saved} className="h-8 px-3 rounded-lg border text-sm">
              {saved ? 'Saved' : 'Save to Library'}
            </button>
          )}
          {material.url && (
            <a href={material.url} target="_blank" rel="noreferrer" className="h-8 px-3 rounded-lg border text-sm inline-flex items-center">Open Original</a>
          )}
          <button type="button" onClick={toggleFullscreen} className="h-8 px-3 rounded-lg bg-[#0F766E] text-white text-sm">
            {fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
          </button>
        </div>
        <div className="px-3 sm:px-4 pb-2 flex flex-wrap items-center gap-2">
          {MODES.map(([id, label]) => (
            <button key={id} type="button" onClick={() => setMode(id)} className={`h-8 px-3 rounded-full text-xs ${mode === id ? 'bg-[#0F766E] text-white' : 'border'}`}>{label}</button>
          ))}
          <label className="text-xs flex items-center gap-1">Brightness<input type="range" min="70" max="130" value={brightness} onChange={(event) => setBrightness(Number(event.target.value))} /></label>
          <label className="text-xs flex items-center gap-1">Contrast<input type="range" min="80" max="140" value={contrast} onChange={(event) => setContrast(Number(event.target.value))} /></label>
          <label className="text-xs flex items-center gap-1">Zoom<input type="range" min="80" max="140" value={zoom} onChange={(event) => setZoom(Number(event.target.value))} /></label>
          <button type="button" className="h-8 px-3 rounded-lg border text-xs" onClick={() => setZoom(100)}>Fit</button>
        </div>
      </div>

      {embed ? (
        <div className="flex-1 min-h-0 overflow-auto bg-black/5">
          <div className="origin-top mx-auto" style={{ width: `${zoom}%`, filter }}>
            <iframe title="Study reader" src={embed} className="w-full bg-white" style={{ height: fullscreen ? 'calc(100vh - 96px)' : 'calc(100vh - 112px)', border: 0 }} allowFullScreen />
          </div>
        </div>
      ) : (
        <div className="p-6">
          <p className="text-sm">This resource cannot be embedded. Open it in a new tab:</p>
          <a className="text-[#0F766E] break-all" href={material.url} target="_blank" rel="noreferrer">{material.url}</a>
        </div>
      )}
    </div>
  );
}
