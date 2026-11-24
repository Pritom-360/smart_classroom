import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-[#FDFBF7] dark:bg-[#19191B] border-t border-[#1F1B16]/10 dark:border-[#EDEDED]/10 transition-colors duration-150 py-12 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">

          {/* Brand */}
          <div className="space-y-3 sm:col-span-2">
            <div className="flex items-center gap-2.5">
              <img
                src={`${import.meta.env.BASE_URL}iconi.png`}
                alt="Smart Classroom mark"
                className="w-6 h-6 object-contain rounded-[4px]"
              />
              <span className="font-semibold text-[16px] text-[#1F1B16] dark:text-[#EDEDED]">Smart Classroom</span>
            </div>
            <p className="text-[14px] text-[#5E554A] dark:text-[#A1A1A6] max-w-sm leading-relaxed">
              Open-access university lecture notes, STEM simulators, and academic research competitions.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <a href="https://www.facebook.com/profile.php?id=61576756049338" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-[6px] bg-[#EFE9DF] dark:bg-[#232325] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 text-[#5E554A] dark:text-[#A1A1A6] hover:text-[#1E40AF] dark:hover:text-[#60A5FA] flex items-center justify-center transition-colors" aria-label="Facebook">
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M9 8h-3v4h3v12h5v-12h3.642l.358-4h-4v-1.667c0-.955.192-1.333 1.115-1.333h2.885v-5h-3.808c-3.596 0-5.192 1.583-5.192 4.615v3.385z"/>
                </svg>
              </a>
              <a href="https://www.linkedin.com/in/arup-bhowmik-pritom-a7a7a23a4/" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-[6px] bg-[#EFE9DF] dark:bg-[#232325] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 text-[#5E554A] dark:text-[#A1A1A6] hover:text-[#1E40AF] dark:hover:text-[#60A5FA] flex items-center justify-center transition-colors" aria-label="LinkedIn">
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
                </svg>
              </a>
              <a href="https://www.youtube.com/@CodeWithPritom-360" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-[6px] bg-[#EFE9DF] dark:bg-[#232325] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 text-[#5E554A] dark:text-[#A1A1A6] hover:text-[#1E40AF] dark:hover:text-[#60A5FA] flex items-center justify-center transition-colors" aria-label="YouTube">
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M23.498 6.163c-.272-1.216-1.14-2.197-2.3-2.472-2.046-.541-10.232-.541-10.232-.541s-8.186 0-10.232.541c-1.16.275-2.028 1.256-2.3 2.472-.54 2.052-.54 6.337-.54 6.337s0 4.285.54 6.337c.272 1.216 1.14 2.197 2.3 2.472 2.046.541 10.232.541 10.232.541s8.186 0 10.232-.541c1.16-.275 2.028-1.256 2.3-2.472.54-2.052.54-6.337.54-6.337s0-4.285-.54-6.337zm-14.498 9.337v-7l6.5 3.5-6.5 3.5z"/>
                </svg>
              </a>
              <a href="https://github.com/CodeWithPritom" target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-[6px] bg-[#EFE9DF] dark:bg-[#232325] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 text-[#5E554A] dark:text-[#A1A1A6] hover:text-[#1E40AF] dark:hover:text-[#60A5FA] flex items-center justify-center transition-colors" aria-label="GitHub">
                <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                </svg>
              </a>
            </div>
          </div>

          {/* Library */}
          <div>
            <h4 className="text-[13px] font-medium text-[#1F1B16] dark:text-[#EDEDED] mb-3">Library</h4>
            <ul className="space-y-2 text-[14px] text-[#5E554A] dark:text-[#A1A1A6]">
              <li><a href="https://www.catalyst-smart-classroom.me/index.html" className="hover:text-[#1E40AF] dark:hover:text-[#60A5FA] transition-colors">Home</a></li>
              <li><a href="https://www.catalyst-smart-classroom.me/subjects.html" className="hover:text-[#1E40AF] dark:hover:text-[#60A5FA] transition-colors">Subjects</a></li>
              <li><a href="https://www.catalyst-smart-classroom.me/simulators.html" className="hover:text-[#1E40AF] dark:hover:text-[#60A5FA] transition-colors">Simulators</a></li>
              <li><a href="https://www.catalyst-smart-classroom.me/about.html" className="hover:text-[#1E40AF] dark:hover:text-[#60A5FA] transition-colors">About me</a></li>
            </ul>
          </div>

          {/* Ecosystem */}
          <div>
            <h4 className="text-[13px] font-medium text-[#1F1B16] dark:text-[#EDEDED] mb-3">Ecosystem</h4>
            <ul className="space-y-2 text-[14px] text-[#5E554A] dark:text-[#A1A1A6]">
              <li><Link to="/" className="hover:text-[#1E40AF] dark:hover:text-[#60A5FA] transition-colors">Challenges</Link></li>
              <li><Link to="/leaderboard" className="hover:text-[#1E40AF] dark:hover:text-[#60A5FA] transition-colors">Leaderboard</Link></li>
              <li><a href="https://scholarhub-ai.me" target="_blank" rel="noopener noreferrer" className="hover:text-[#1E40AF] dark:hover:text-[#60A5FA] transition-colors">ScholarHub AI</a></li>
              <li><a href="https://ewu-studentsdesk.vercel.app/" target="_blank" rel="noopener noreferrer" className="hover:text-[#1E40AF] dark:hover:text-[#60A5FA] transition-colors">EWU Student Desk</a></li>
            </ul>
          </div>

        </div>

        <div className="mt-10 pt-6 border-t border-[#1F1B16]/10 dark:border-[#EDEDED]/10 flex flex-wrap items-center justify-between gap-4 text-[13px] text-[#7B7266] dark:text-[#85858B]">
          <span>&copy; {new Date().getFullYear()} Smart Classroom by Arup Bhowmik Pritom. All rights reserved.</span>
          <a href="https://www.catalyst-smart-classroom.me/privacy.html" className="hover:text-[#1E40AF] dark:hover:text-[#60A5FA] transition-colors">Privacy policy</a>
        </div>
      </div>
    </footer>
  );
}
