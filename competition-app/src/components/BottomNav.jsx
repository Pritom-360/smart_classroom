import { NavLink } from 'react-router-dom';
import { Trophy, BookOpen, Users, Briefcase, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const itemClass = ({ isActive }) =>
  `flex flex-col items-center justify-center gap-0.5 text-[11px] min-h-12 ${isActive ? 'text-[#0F766E] font-medium' : 'text-[#4A5C58] dark:text-[#A1A1A6]'}`;

export default function BottomNav() {
  const { user } = useAuth();
  return (
    <nav className="min-[961px]:hidden fixed bottom-0 inset-x-0 z-50 border-t border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 bg-[#FFFFFF]/95 dark:bg-[#12201D]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
      <div className="grid grid-cols-5 h-14">
        <a href="/subjects.html" className="flex flex-col items-center justify-center gap-0.5 text-[11px] min-h-12 text-[#4A5C58] dark:text-[#A1A1A6]"><BookOpen className="w-4 h-4" />Courses</a>
        <NavLink to="/microjobs" className={itemClass}><Briefcase className="w-4 h-4" />Microjobs</NavLink>
        <NavLink to="/league" className={itemClass}><Users className="w-4 h-4" />League</NavLink>
        <NavLink to="/compete" className={itemClass}><Trophy className="w-4 h-4" />Compete</NavLink>
        <NavLink to={user ? '/dashboard' : '/login'} className={itemClass}><User className="w-4 h-4" />Me</NavLink>
      </div>
    </nav>
  );
}
