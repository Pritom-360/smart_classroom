import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../portal/CartContext';
import { api } from '../portal/client';
import { rememberReturn } from '../portal/returnTo';

function loadYouTube() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  return new Promise((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (previous) previous();
      resolve(window.YT);
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.body.appendChild(tag);
    }
  });
}

export default function Classroom() {
  const { user, profile } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const code = params.get('id') || '';
  const [data, setData] = useState(null);
  const [index, setIndex] = useState(0);
  const [notes, setNotes] = useState('');
  const [review, setReview] = useState({ rating: 5, reviewText: '', improvementText: '' });
  const [celebrate, setCelebrate] = useState(false);
  const playerRef = useRef(null);

  const load = async () => {
    const next = await api('/api/learn-auth', { auth: true, method: 'POST', body: { op: 'classroom', courseCode: code } });
    setData(next);
    return next;
  };

  useEffect(() => {
    if (!user) {
      rememberReturn(`/classroom?id=${code}`);
      navigate('/login');
      return;
    }
    if (code) load().catch((error) => setData({ error: error.message }));
  }, [user, code]);

  const lessons = [...(data?.lessons || [])].sort((a, b) => Number(a.lessonNumber) - Number(b.lessonNumber));
  const completed = new Set((data?.completed || []).map(Number));
  const lesson = lessons[index];
  const unlocked = index === 0 || (lessons[index - 1] && completed.has(Number(lessons[index - 1].lessonNumber)));
  const currentDone = lesson ? completed.has(Number(lesson.lessonNumber)) : false;
  const completedValid = lessons.filter((item) => completed.has(Number(item.lessonNumber))).length;
  const percent = typeof data?.percent === 'number'
    ? data.percent
    : (lessons.length ? Math.min(100, Math.max(0, Math.round((completedValid / lessons.length) * 100))) : 0);

  useEffect(() => {
    setNotes(localStorage.getItem(`notelab_notes_${code}_${index}`) || '');
  }, [code, index]);

  useEffect(() => {
    if (!lesson?.videoUrl || !unlocked) return undefined;
    let player;
    let dead = false;
    loadYouTube().then((YT) => {
      if (dead || !document.getElementById('yt-player')) return;
      player = new YT.Player('yt-player', {
        videoId: lesson.videoUrl,
        playerVars: { modestbranding: 1, rel: 0 },
        events: {
          onStateChange: (event) => {
            if (event.data === YT.PlayerState.ENDED) complete(lesson.lessonNumber);
          },
        },
      });
      playerRef.current = player;
    });
    return () => {
      dead = true;
      if (player?.destroy) player.destroy();
    };
  }, [lesson?.videoUrl, index, unlocked]);

  const complete = async (lessonNumber) => {
    if (completed.has(Number(lessonNumber))) return;
    await api('/api/learn-auth', { auth: true, method: 'POST', body: { op: 'progress', courseCode: code, lessonNumber } });
    const next = await load();
    const total = (next.lessons || []).length;
    const done = (next.lessons || []).filter((item) => (next.completed || []).map(Number).includes(Number(item.lessonNumber))).length;
    if (total && done >= total) setCelebrate(true);
  };

  if (!data) return <div className="min-h-[50vh] flex items-center justify-center">Loading classroom…</div>;
  if (data.error) return <p className="p-10 text-[#DC2626]">{data.error}</p>;
  if (data.locked) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-3">
        <h1 className="font-display text-3xl">{data.course.title}</h1>
        <p>This classroom is locked. Enroll to watch lessons.</p>
        {data.course.price === 0 ? (
          <button type="button" className="h-10 px-4 rounded-lg bg-[#0F766E] text-white" onClick={async () => {
            await api('/api/learn-auth', { auth: true, method: 'POST', body: { op: 'enroll', courseCode: data.course.courseCode } });
            load();
          }}>Enroll free</button>
        ) : (
          <button type="button" className="h-10 px-4 rounded-lg bg-[#0F766E] text-white" onClick={() => cart.add(data.course)}>Add to cart</button>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 grid lg:grid-cols-[260px_1fr] gap-6">
      <aside className="space-y-2">
        <p className="text-sm">{percent}% complete</p>
        <div className="h-2 rounded-full bg-[#E8F0EE]"><div className="h-2 rounded-full bg-[#0F766E]" style={{ width: `${percent}%` }} /></div>
        {lessons.map((item, itemIndex) => {
          const open = itemIndex === 0 || completed.has(Number(lessons[itemIndex - 1].lessonNumber));
          return (
            <button key={item.lessonNumber} type="button" disabled={!open} onClick={() => setIndex(itemIndex)} className={`block w-full text-left text-sm rounded-lg px-3 py-2 ${itemIndex === index ? 'bg-[#0F766E] text-white' : 'bg-[#FFFFFF] dark:bg-[#12201D]'} disabled:opacity-40`}>
              {open ? '' : 'Locked · '}{itemIndex + 1}. {item.title}
            </button>
          );
        })}
      </aside>
      <section className="space-y-4">
        <div className="flex justify-between gap-3">
          <h1 className="font-display text-3xl">{data.course.title}</h1>
          <Link to="/my-courses" className="text-sm underline">My courses</Link>
        </div>
        <p className="text-sm text-[#6B7C77]">{profile?.fullName || user?.name} · {percent}%</p>
        {unlocked && lesson?.videoUrl ? (
          <div className="aspect-video bg-black rounded-xl overflow-hidden"><div id="yt-player" className="w-full h-full" /></div>
        ) : (
          <div className="aspect-video rounded-xl bg-[#E8F0EE] dark:bg-[#1A2B27] flex items-center justify-center">This lesson is locked.</div>
        )}
        <div className="flex gap-2">
          <button type="button" disabled={!unlocked || currentDone} onClick={() => complete(lesson.lessonNumber)} className="h-10 px-4 rounded-lg border border-[#0F1C1A]/15 disabled:opacity-40">
            {currentDone ? 'Completed' : 'Mark as complete'}
          </button>
          <button type="button" disabled={!currentDone || index >= lessons.length - 1} onClick={() => setIndex((value) => value + 1)} className="h-10 px-4 rounded-lg bg-[#0F766E] text-white disabled:opacity-40">
            Next
          </button>
        </div>
        <label className="block text-sm">
          Notes for this lesson
          <textarea value={notes} onChange={(event) => { setNotes(event.target.value); localStorage.setItem(`notelab_notes_${code}_${index}`, event.target.value); }} className="mt-1 w-full min-h-28 rounded-xl border border-[#0F1C1A]/10 bg-transparent p-3" />
        </label>
        {percent >= 100 && (
          <form className="border border-[#0F1C1A]/10 rounded-xl p-4 space-y-2" onSubmit={async (event) => {
            event.preventDefault();
            await api('/api/learn-auth', { auth: true, method: 'POST', body: { op: 'review', courseCode: code, ...review } });
            setCelebrate(false);
          }}>
            <p className="font-medium">Rate this course</p>
            <input type="number" min="1" max="5" value={review.rating} onChange={(event) => setReview({ ...review, rating: Number(event.target.value) })} className="h-10 rounded-lg border px-3 bg-transparent" />
            <textarea placeholder="What worked" value={review.reviewText} onChange={(event) => setReview({ ...review, reviewText: event.target.value })} className="w-full min-h-20 rounded-lg border p-3 bg-transparent" />
            <textarea placeholder="What to improve" value={review.improvementText} onChange={(event) => setReview({ ...review, improvementText: event.target.value })} className="w-full min-h-20 rounded-lg border p-3 bg-transparent" />
            <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Submit review</button>
          </form>
        )}
      </section>
      {celebrate && <div className="fixed inset-0 pointer-events-none z-[60] overflow-hidden">{Array.from({ length: 24 }).map((_, i) => <span key={i} className="absolute top-0 text-2xl animate-bounce" style={{ left: `${(i * 4) % 100}%`, animationDelay: `${i * 40}ms` }}>✦</span>)}</div>}
    </div>
  );
}
