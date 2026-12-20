import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api } from '../portal/client';
import ProfileProgress from './ProfileProgress';

const SOURCES = ['Friend / Campus', 'Facebook / Group', 'YouTube', 'Google Search', 'Competition / Workshop', 'LinkedIn', 'Other'];
const GOALS = ['Course Notes & Exams', 'Find Teammates / Projects', 'Jobs & Internships', 'Side Hustle / Content / Vlog', 'Skill Courses & Workshops'];

export default function OnboardingGate() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ source: '', sourceOther: '', goals: [], university: '', academicYear: '', improveNote: '' });

  useEffect(() => {
    if (loading || !user) return undefined;
    let stop = false;
    api('/api/onboarding', { auth: true })
      .then((data) => {
        if (!stop && !data.done) setOpen(true);
      })
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, [user, loading]);

  if (!open) return null;

  const finish = async (skip, next) => {
    await api('/api/onboarding', { auth: true, method: 'POST', body: { ...form, skip } }).catch(() => {});
    setOpen(false);
    if (next) navigate(next);
  };

  const toggleGoal = (goal) => {
    setForm((prev) => {
      if (prev.goals.includes(goal)) return { ...prev, goals: prev.goals.filter((item) => item !== goal) };
      if (prev.goals.length >= 2) return prev;
      return { ...prev, goals: [...prev.goals, goal] };
    });
  };

  return (
    <div className="fixed inset-0 z-[85] bg-black/40 flex items-end sm:items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#FFFFFF] dark:bg-[#12201D] p-5 space-y-4">
        {step === 1 ? (
          <>
            <h2 className="font-display text-2xl">A few quick taps</h2>
            <div className="flex flex-wrap gap-2">
              {SOURCES.map((item) => (
                <button key={item} type="button" onClick={() => setForm({ ...form, source: item })} className={`h-9 px-3 rounded-full text-sm ${form.source === item ? 'bg-[#0F766E] text-white' : 'border'}`}>{item}</button>
              ))}
            </div>
            {form.source === 'Other' && <input value={form.sourceOther} onChange={(event) => setForm({ ...form, sourceOther: event.target.value })} placeholder="Where did you hear about us?" className="w-full h-10 rounded-lg border px-3 bg-transparent" />}
            <div className="flex flex-wrap gap-2">
              {GOALS.map((item) => (
                <button key={item} type="button" onClick={() => toggleGoal(item)} className={`h-9 px-3 rounded-full text-sm ${form.goals.includes(item) ? 'bg-[#0F766E] text-white' : 'border'}`}>{item}</button>
              ))}
            </div>
            <input value={form.university} onChange={(event) => setForm({ ...form, university: event.target.value })} placeholder="University" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <input value={form.academicYear} onChange={(event) => setForm({ ...form, academicYear: event.target.value })} placeholder="Year or semester" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <input value={form.improveNote} onChange={(event) => setForm({ ...form, improveNote: event.target.value })} placeholder="What should SRLeague improve next?" className="w-full h-10 rounded-lg border px-3 bg-transparent" />
            <button type="button" className="h-10 px-4 rounded-lg bg-[#0F766E] text-white" onClick={() => setStep(2)}>Continue</button>
          </>
        ) : (
          <>
            <h2 className="font-display text-2xl">What next?</h2>
            <ProfileProgress compact />
            <button type="button" className="w-full text-left rounded-2xl border p-4" onClick={() => finish(false, '/profile/edit')}>
              <strong>Complete my League profile</strong>
              <p className="text-sm text-[#4A5C58]">Get matched for projects, internships, and squads.</p>
            </button>
            <button type="button" className="w-full text-left rounded-2xl border p-4" onClick={() => finish(false, '/welcome')}>
              <strong>Go to my study plan</strong>
              <p className="text-sm text-[#4A5C58]">You can finish the profile later.</p>
            </button>
          </>
        )}
        <button type="button" className="text-sm underline" onClick={() => finish(true)}>Skip for now</button>
      </div>
    </div>
  );
}
