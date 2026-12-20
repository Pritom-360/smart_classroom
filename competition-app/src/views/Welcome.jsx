import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../portal/client';

const GOALS = [
  ['cgpa', 'CGPA boost'],
  ['semester', 'Semester survival'],
  ['career', 'Internship / career prep'],
  ['research', 'Competition / research'],
];

export default function Welcome() {
  const [tab, setTab] = useState(() => new URLSearchParams(window.location.hash.split('?')[1] || '').get('tab') || 'plan');
  const [state, setState] = useState(null);
  const [intake, setIntake] = useState({
    university: '',
    department: '',
    semester: '',
    courses: '',
    examDate: '',
    hours: 2,
    goal: 'semester',
    tone: 'banglish',
    customGoal: '',
  });
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState(['', '']);
  const [tasks, setTasks] = useState([]);
  const [plan, setPlan] = useState(null);
  const [quota, setQuota] = useState(null);
  const [msg, setMsg] = useState('');
  const [chat, setChat] = useState('');
  const [reply, setReply] = useState('');
  const [audit, setAudit] = useState(null);
  const [digest, setDigest] = useState('daily');
  const [busy, setBusy] = useState(false);
  const [customTask, setCustomTask] = useState('');

  const load = async () => {
    const data = await api('/api/study-plan', { auth: true });
    setState(data);
    setQuota(data.quota);
    setPlan(data.plan);
    setTasks(data.tasks || []);
    if (data.intake?.university || data.intake?.courses) {
      setIntake({
        ...intake,
        ...data.intake,
        courses: Array.isArray(data.intake.courses) ? data.intake.courses.join(', ') : data.intake.courses || '',
      });
    }
    try {
      const pref = await api('/api/daily-digest', { auth: true });
      if (pref.cadence) setDigest(pref.cadence);
    } catch {
      /* prefs optional */
    }
  };

  useEffect(() => {
    load().catch((error) => setMsg(error.message));
  }, []);

  const weekDone = useMemo(() => {
    if (!tasks.length) return 0;
    return Math.round((tasks.filter((task) => task.done).length / tasks.length) * 100);
  }, [tasks]);

  const saveTasks = async (next) => {
    setTasks(next);
    const data = await api('/api/study-plan', { auth: true, method: 'POST', body: { op: 'save-tasks', tasks: next } });
    setQuota(data.quota || quota);
  };

  const startInterview = async (event) => {
    event.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      await api('/api/study-plan', {
        auth: true,
        method: 'POST',
        body: { op: 'save-intake', ...intake, courses: intake.courses.split(/[\s,]+/).filter(Boolean) },
      });
      const follow = await api('/api/study-plan', { auth: true, method: 'POST', body: { op: 'followup' } });
      setQuestions(follow.questions || []);
      setQuota(follow.quota || quota);
      if (!(follow.questions || []).length) await generate([]);
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  const generate = async (given) => {
    setBusy(true);
    try {
      const data = await api('/api/study-plan', { auth: true, method: 'POST', body: { op: 'generate', answers: given } });
      setPlan(data.plan);
      setTasks(data.tasks || []);
      setQuota(data.quota || quota);
      setQuestions([]);
      if (data.fallback) setMsg('AI quota is finished for today. A rule-based plan is ready.');
    } catch (error) {
      setMsg(error.message);
    } finally {
      setBusy(false);
    }
  };

  const codes = state?.courseCodes || [];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-5">
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-[#0F766E]">SRLeague</p>
          <h1 className="font-display text-4xl">My plan</h1>
        </div>
        <div className="flex gap-2">
          <button type="button" className={`h-9 px-3 rounded-lg text-sm ${tab === 'plan' ? 'bg-[#0F766E] text-white' : 'border'}`} onClick={() => setTab('plan')}>Plan</button>
          <button type="button" className={`h-9 px-3 rounded-lg text-sm ${tab === 'settings' ? 'bg-[#0F766E] text-white' : 'border'}`} onClick={() => setTab('settings')}>Settings</button>
        </div>
      </div>
      {quota && <p className="text-sm rounded-full border px-3 py-1 w-fit">AI Friend: {quota.chatLeft}/{quota.chatLimit} left today</p>}
      {msg && <p className="text-sm text-[#DC2626]">{msg}</p>}

      {tab === 'settings' && (
        <form className="rounded-2xl border bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-3" onSubmit={async (event) => {
          event.preventDefault();
          await api('/api/daily-digest', { auth: true, method: 'POST', body: { op: 'prefs', cadence: digest } });
          setMsg('Digest preference saved.');
        }}>
          <h2 className="font-medium">Morning study digest</h2>
          <select value={digest} onChange={(event) => setDigest(event.target.value)} className="w-full h-10 rounded-lg border px-3 bg-transparent">
            <option value="daily">Daily, 8 AM</option>
            <option value="thrice">3x a week, Sun/Tue/Thu</option>
            <option value="weekly">Weekly, Friday</option>
            <option value="off">Off</option>
          </select>
          <button className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Save preference</button>
        </form>
      )}

      {tab === 'plan' && !plan && (
        <form onSubmit={startInterview} className="rounded-2xl border bg-[#FFFFFF] dark:bg-[#12201D] p-5 space-y-3">
          <p className="text-sm text-[#4A5C58]">Tell us your semester once. The plan uses live SRLeague courses, labs, and workshops.</p>
          <input className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="University" value={intake.university} onChange={(event) => setIntake({ ...intake, university: event.target.value })} />
          <input className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="Department" value={intake.department} onChange={(event) => setIntake({ ...intake, department: event.target.value })} />
          <input className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="Semester or stage" value={intake.semester} onChange={(event) => setIntake({ ...intake, semester: event.target.value })} />
          <input className="w-full h-10 rounded-lg border px-3 bg-transparent" list="course-codes" placeholder="Course codes, e.g. CSE103, PHY109" value={intake.courses} onChange={(event) => setIntake({ ...intake, courses: event.target.value })} />
          <datalist id="course-codes">{codes.map((code) => <option key={code} value={code} />)}</datalist>
          <input type="date" className="w-full h-10 rounded-lg border px-3 bg-transparent" value={intake.examDate} onChange={(event) => setIntake({ ...intake, examDate: event.target.value })} />
          <select className="w-full h-10 rounded-lg border px-3 bg-transparent" value={intake.hours} onChange={(event) => setIntake({ ...intake, hours: Number(event.target.value) })}>
            <option value={1}>1 hour a day</option>
            <option value={2}>2 hours a day</option>
            <option value={3}>3+ hours a day</option>
          </select>
          <select className="w-full h-10 rounded-lg border px-3 bg-transparent" value={intake.goal} onChange={(event) => setIntake({ ...intake, goal: event.target.value })}>
            {GOALS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
          <input className="w-full h-10 rounded-lg border px-3 bg-transparent" placeholder="Optional custom goal" value={intake.customGoal} onChange={(event) => setIntake({ ...intake, customGoal: event.target.value })} />
          <select className="w-full h-10 rounded-lg border px-3 bg-transparent" value={intake.tone} onChange={(event) => setIntake({ ...intake, tone: event.target.value })}>
            <option value="banglish">Banglish friend</option>
            <option value="bn">Bangla</option>
            <option value="en">English</option>
          </select>
          <button disabled={busy} className="h-11 w-full rounded-lg bg-[#0F766E] text-white">{busy ? 'Working…' : 'Build my plan'}</button>
        </form>
      )}

      {questions.length > 0 && (
        <div className="rounded-2xl border p-4 space-y-3 bg-[#FFFFFF] dark:bg-[#12201D]">
          {questions.map((question, index) => (
            <label key={question} className="block text-sm">{question}
              <input className="mt-1 w-full h-10 rounded-lg border px-3 bg-transparent" value={answers[index] || ''} onChange={(event) => setAnswers((prev) => prev.map((item, i) => (i === index ? event.target.value : item)))} />
            </label>
          ))}
          <button type="button" className="h-10 px-4 rounded-lg bg-[#0F766E] text-white" onClick={() => generate(answers)}>Generate plan</button>
        </div>
      )}

      {plan && tab === 'plan' && (
        <div className="space-y-4">
          <section className="rounded-2xl border bg-[#FFFFFF] dark:bg-[#12201D] p-4 space-y-2">
            <div className="flex flex-wrap justify-between gap-2">
              <h2 className="font-display text-2xl">This week</h2>
              <button type="button" className="text-sm underline" onClick={() => { setPlan(null); setQuestions([]); }}>Rebuild plan</button>
            </div>
            <p>{plan.summary}</p>
            <p className="text-sm text-[#4A5C58]">{plan.career}</p>
            <p className="text-sm text-[#4A5C58]">{plan.exam}</p>
            <p className="text-sm">Streak {state?.streak || 0} days · Week {weekDone}% · {state?.snapshot}</p>
            <div className="h-2 rounded-full bg-[#E8F0EE]"><div className="h-2 rounded-full bg-[#0F766E]" style={{ width: `${weekDone}%` }} /></div>
          </section>

          <section className="space-y-2">
            <h2 className="font-medium">Tasks</h2>
            {tasks.map((task) => (
              <div key={task.id} className="rounded-xl border bg-[#FFFFFF] dark:bg-[#12201D] p-3 space-y-2">
                <label className="flex gap-2 text-sm">
                  <input type="checkbox" checked={Boolean(task.done)} onChange={() => saveTasks(tasks.map((item) => item.id === task.id ? { ...item, done: !item.done, doneAt: !item.done ? new Date().toISOString() : '' } : item))} />
                  <span>{task.day ? `${task.day} · ` : ''}{task.title} · {task.minutes} min · {task.priority}</span>
                </label>
                <div className="flex flex-wrap gap-2 text-xs">
                  {task.href && <a className="underline" href={task.href}>Open resource</a>}
                  {['weak', 'okay', 'mastered'].map((level) => (
                    <button key={level} type="button" className={`px-2 py-1 rounded border ${task.confidence === level ? 'bg-[#0F766E] text-white' : ''}`} onClick={() => saveTasks(tasks.map((item) => item.id === task.id ? { ...item, confidence: level } : item))}>{level}</button>
                  ))}
                  <button type="button" className="text-[#DC2626]" onClick={() => saveTasks(tasks.filter((item) => item.id !== task.id))}>Delete</button>
                </div>
              </div>
            ))}
            <form className="flex gap-2" onSubmit={(event) => {
              event.preventDefault();
              if (!customTask.trim()) return;
              saveTasks([...tasks, { id: `c${Date.now()}`, title: customTask.trim(), minutes: 30, priority: 'medium', href: '/subjects.html', done: false }]);
              setCustomTask('');
            }}>
              <input value={customTask} onChange={(event) => setCustomTask(event.target.value)} placeholder="Add a custom task" className="flex-1 h-10 rounded-lg border px-3 bg-transparent" />
              <button className="h-10 px-4 rounded-lg border">Add</button>
            </form>
          </section>

          <section className="rounded-2xl border p-4 space-y-3 bg-[#FFFFFF] dark:bg-[#12201D]">
            <button type="button" className="h-10 px-4 rounded-lg bg-[#0F766E] text-white" onClick={async () => {
              setBusy(true);
              try {
                const data = await api('/api/study-plan', { auth: true, method: 'POST', body: { op: 'audit' } });
                setAudit(data.audit || { wentWell: data.reply, slipping: '', adjustments: [] });
                setQuota(data.quota || quota);
              } catch (error) {
                setMsg(error.message);
              } finally {
                setBusy(false);
              }
            }}>Audit my week with AI</button>
            {audit && (
              <div className="text-sm space-y-2">
                <p><strong>Went well:</strong> {audit.wentWell}</p>
                <p><strong>Slipping:</strong> {audit.slipping}</p>
                <ul className="list-disc pl-5">{(audit.adjustments || []).map((item) => <li key={item}>{item}</li>)}</ul>
                {audit.tasks && <button type="button" className="underline" onClick={() => saveTasks(audit.tasks)}>Apply AI adjustments to my tracker</button>}
              </div>
            )}
            <form className="flex gap-2" onSubmit={async (event) => {
              event.preventDefault();
              if (!chat.trim()) return;
              const data = await api('/api/study-plan', { auth: true, method: 'POST', body: { op: 'chat', message: chat } });
              setReply(data.reply);
              setQuota(data.quota || quota);
              setChat('');
            }}>
              <input value={chat} onChange={(event) => setChat(event.target.value)} placeholder="Ask your study friend" className="flex-1 h-10 rounded-lg border px-3 bg-transparent" />
              <button className="h-10 px-4 rounded-lg border">Send</button>
            </form>
            {reply && <p className="text-sm">{reply}</p>}
          </section>
        </div>
      )}
    </div>
  );
}
