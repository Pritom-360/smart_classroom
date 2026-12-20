import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../portal/client';

export default function MyCourses() {
  const [courses, setCourses] = useState([]);
  const [settings, setSettings] = useState(null);
  const [certificate, setCertificate] = useState(null);

  useEffect(() => {
    api('/api/learn-auth', { auth: true, method: 'POST', body: { op: 'mine' } }).then((data) => {
      setCourses(data.courses || []);
      setSettings(data.settings);
    });
  }, []);

  const download = async () => {
    const node = document.getElementById('certificate-sheet');
    if (!node) return;
    const { toPng } = await import('html-to-image');
    const { jsPDF } = await import('jspdf');
    const url = await toPng(node, { pixelRatio: 2 });
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    pdf.addImage(url, 'PNG', 0, 0, 297, 210);
    pdf.save(`${certificate.courseCode}-certificate.pdf`);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-5">
      <h1 className="font-display text-4xl">My courses</h1>
      {!courses.length && <p className="text-sm text-[#6B7C77]">You have not enrolled yet. <Link to="/courses" className="underline">Browse courses</Link></p>}
      {courses.map((course) => (
        <article key={course.courseCode} className="border border-[#0F1C1A]/10 rounded-2xl p-4 bg-[#FFFFFF] dark:bg-[#12201D]">
          <div className="flex justify-between gap-3">
            <div>
              <h2 className="font-medium text-lg">{course.title}</h2>
              <p className="text-sm text-[#6B7C77]">{course.percent}% complete · {course.completed}/{course.total} lessons</p>
            </div>
            <Link to={`/classroom?id=${course.courseCode}`} className="h-10 px-4 rounded-lg bg-[#0F766E] text-white dark:bg-[#EDEDED] dark:text-[#0B1614] inline-flex items-center text-sm">
              {course.percent === 0 ? 'Start' : course.percent === 100 ? 'Restart' : 'Continue'}
            </Link>
          </div>
          <div className="mt-3 h-2 rounded-full bg-[#E8F0EE] dark:bg-[#1A2B27]"><div className="h-2 rounded-full bg-[#0F766E]" style={{ width: `${course.percent}%` }} /></div>
          {course.percent >= 100 && (
            <button type="button" className="mt-3 text-sm underline" onClick={() => setCertificate(course)}>Download certificate</button>
          )}
        </article>
      ))}
      {certificate && (
        <div className="fixed inset-0 z-[70] bg-black/45 flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] dark:bg-[#12201D] rounded-2xl p-4 max-w-3xl w-full">
            <div id="certificate-sheet" className="bg-[#fffaf3] text-[#0F1C1A] aspect-[297/210] p-10 border-8 border-[#0F766E] flex flex-col justify-between">
              <div>
                <p className="tracking-[0.2em] text-xs">{settings?.brandName || 'SRLeague'}</p>
                <h2 className="font-display text-4xl mt-6">Certificate of completion</h2>
                <p className="mt-4 text-lg">{certificate.title}</p>
                <p className="mt-2">Credential {certificate.courseCode}-{Date.now().toString(36).toUpperCase()}</p>
              </div>
              <div className="flex justify-between text-sm">
                <p>{new Date().toLocaleDateString()}</p>
                <p>{settings?.signatoryName}<br />{settings?.signatoryTitle}</p>
              </div>
            </div>
            <div className="mt-3 flex gap-3">
              <button type="button" onClick={download} className="h-10 px-4 rounded-lg bg-[#0F766E] text-white">Save PDF</button>
              <button type="button" onClick={() => setCertificate(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
