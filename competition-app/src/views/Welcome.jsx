import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';

const PROBLEMS = [
  ['admission', 'ভর্তি পরীক্ষার প্রস্তুতি ছড়ানো', 'Admission prep is scattered and coaching is expensive'],
  ['notes', 'কোর্স কোড দিয়ে নোট খুঁজে পাই না', 'I cannot find the right notes by course code'],
  ['labs', 'ল্যাব সফটওয়্যার ইনস্টল হয় না', 'Lab software will not install on my laptop'],
  ['exam', 'পরীক্ষার সপ্তাহে কী আগে পড়ব জানি না', 'Exam week: I do not know what to study first'],
  ['certificate', 'সিভিতে দেখানোর সার্টিফিকেট নেই', 'I need something real for my CV'],
  ['budget', 'বাড়তি কোর্স কেনার টাকা নেই', 'I cannot pay coaching fees every month'],
  ['bangla', 'বাংলায় বুঝি, পরীক্ষা ইংরেজিতে', 'I think in Bangla, exams are in English'],
  ['phone', 'মোবাইল আর ধীর নেট দিয়ে পড়ি', 'I study on a phone with slow data'],
];

const PLANS = {
  admission: { href: '/subjects.html', label: 'ভর্তি ও নোট', en: 'Admission notes' },
  notes: { href: '/subjects.html', label: 'কোর্স কোডের নোট', en: 'Notes by course code' },
  labs: { href: '/simulators.html', label: 'ব্রাউজার ল্যাব', en: 'Browser labs' },
  exam: { href: '/subjects.html', label: 'আজকের টপিক', en: 'Start with your codes' },
  certificate: { href: '/app/#/compete', label: 'কম্পিটিশন ব্যাজ', en: 'Competition badge' },
  budget: { href: '/app/#/courses', label: 'ফ্রি ও ছোট কোর্স', en: 'Free and small courses' },
  bangla: { href: '/subjects.html', label: 'সহজ নোট', en: 'Plain-language notes' },
  phone: { href: '/simulators.html', label: 'ফোনেই ল্যাব', en: 'Labs on your phone' },
};

export default function Welcome() {
  const [language, setLanguage] = useState('bn');
  const [track, setTrack] = useState('university');
  const [problems, setProblems] = useState(['notes']);
  const [focus, setFocus] = useState('');
  const [saved, setSaved] = useState(false);
  const [msg, setMsg] = useState('');
  const bn = language === 'bn';

  useEffect(() => {
    api('/api/personalize', { auth: true })
      .then((data) => {
        if (!data.goal) return;
        setTrack(data.goal.track);
        setProblems(data.goal.problems.length ? data.goal.problems : ['notes']);
        setFocus(data.goal.focus);
        setLanguage(data.goal.language);
        setSaved(true);
      })
      .catch((error) => setMsg(error.message));
  }, []);

  const toggle = (id) => {
    setProblems((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const save = async (event) => {
    event.preventDefault();
    setMsg('');
    try {
      await api('/api/personalize', { auth: true, method: 'POST', body: { track, problems, focus, language } });
      setSaved(true);
    } catch (error) {
      setMsg(error.message);
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 py-10">
      <form onSubmit={save} className="bg-[#FFFFFF] dark:bg-[#12201D] border border-[#0F1C1A]/10 rounded-2xl p-5 space-y-5">
        <div className="flex justify-between gap-3">
          <p className="text-xs uppercase tracking-wide text-[#0F766E]">SRLeague</p>
          <button type="button" className="text-sm underline" onClick={() => setLanguage(bn ? 'en' : 'bn')}>{bn ? 'English' : 'বাংলা'}</button>
        </div>
        <h1 className="font-display text-3xl leading-tight">{bn ? 'আপনার পড়াশোনা, আপনার মতো সাজানো' : 'Your study desk, set up for you'}</h1>
        <p className="text-sm text-[#4A5C58] dark:text-[#A1A1A6]">{bn ? 'তিনটা উত্তর। তারপর শুধু যেটা আপনার দরকার, সেটা সামনে থাকবে। ব্রাউজ ফ্রি, অ্যাকাউন্ট প্ল্যানের জন্য।' : 'Three answers. Then the site leads with what you actually need. Browsing stays free.'}</p>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{bn ? 'আপনি কে?' : 'Who is studying?'}</legend>
          {[['university', bn ? 'বিশ্ববিদ্যালয়ের শিক্ষার্থী' : 'University student'], ['admission', bn ? 'ভর্তি পরীক্ষার্থী' : 'Admission candidate']].map(([id, label]) => (
            <label key={id} className={`flex gap-2 items-center rounded-xl border p-3 ${track === id ? 'border-[#0F766E]' : 'border-[#0F1C1A]/10'}`}>
              <input type="radio" name="track" checked={track === id} onChange={() => setTrack(id)} />
              {label}
            </label>
          ))}
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">{bn ? 'এখন কোনটা কষ্টের?' : 'What is hard right now?'}</legend>
          {PROBLEMS.map(([id, bangla, english]) => (
            <label key={id} className={`flex gap-2 items-start rounded-xl border p-3 text-sm ${problems.includes(id) ? 'border-[#0F766E]' : 'border-[#0F1C1A]/10'}`}>
              <input type="checkbox" checked={problems.includes(id)} onChange={() => toggle(id)} />
              <span>{bn ? bangla : english}</span>
            </label>
          ))}
        </fieldset>

        <label className="block text-sm">
          {bn ? 'কোর্স কোড বা বিষয় (যেমন CSE103, পদার্থ)' : 'Course codes or subjects (CSE103, physics)'}
          <input value={focus} onChange={(event) => setFocus(event.target.value)} className="mt-1 w-full h-11 rounded-lg border border-[#0F1C1A]/15 px-3 bg-transparent" />
        </label>

        {msg && <p className="text-sm text-[#DC2626]">{msg}</p>}
        <button className="h-11 w-full rounded-lg bg-[#0F766E] text-white font-medium">{bn ? 'আমার প্ল্যান দেখাও' : 'Show my plan'}</button>
        <Link to="/courses" className="block text-center text-sm text-[#6B7C77]">{bn ? 'এখন না, শুধু ঘুরে দেখি' : 'Not now, just browse'}</Link>
      </form>

      {saved && (
        <section className="mt-6 space-y-3">
          <h2 className="font-display text-2xl">{bn ? 'আপনার জন্য' : 'For you'}</h2>
          {focus && <p className="text-sm">{bn ? 'আগে খুলুন' : 'Open first'}: <strong>{focus}</strong></p>}
          <div className="grid gap-2">
            {(problems.length ? problems : ['notes']).map((id) => {
              const item = PLANS[id];
              return (
                <a key={id} href={item.href} className="rounded-xl border border-[#0F1C1A]/10 bg-[#FFFFFF] dark:bg-[#12201D] px-4 py-3">
                  <span className="font-medium">{bn ? item.label : item.en}</span>
                </a>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
