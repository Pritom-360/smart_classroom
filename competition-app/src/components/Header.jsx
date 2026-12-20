import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Sun, Moon, LogOut, LayoutDashboard, Shield, Menu, X, ShoppingBag } from 'lucide-react';
import NotificationBell from './NotificationBell';
import GlobalSearch from './GlobalSearch';
import { useCart } from '../portal/CartContext';
import { readTheme, writeTheme } from '../lib/theme';

const linkClass = 'px-2 py-2 rounded-[6px] whitespace-nowrap hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] hover:text-[#0F1C1A] dark:hover:text-[#EDEDED] transition-colors';

export default function Header() {
  const { user, profile, signOut } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [theme, setTheme] = useState(readTheme);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    writeTheme(theme);
  }, [theme]);

  useEffect(() => {
    setMobileMenuOpen(false);
    setMoreOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/login');
    } catch (err) {
      console.error('Logout error:', err.message);
    }
  };

  const isAdmin = Boolean(user?.labels?.includes('admin') || profile?.role === 'admin');
  const competeActive = location.pathname === '/' || location.pathname.startsWith('/compete');

  return (
    <header className="sticky top-0 z-50 bg-[#FFFFFF]/85 dark:bg-[#12201D]/85 backdrop-blur-md border-b border-[#0F1C1A]/10 dark:border-[#EDEDED]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <a href="/" className="flex items-center gap-2.5 shrink-0">
          <img src={`${import.meta.env.BASE_URL}srleague.png?v=2`} alt="SRLeague" className="w-7 h-7 object-contain rounded-[4px]" />
          <span className="font-semibold text-[16px] leading-none tracking-[-0.01em] text-[#0F1C1A] dark:text-[#EDEDED]">SRLeague</span>
        </a>

        <nav className="hidden lg:flex items-center gap-0.5 text-[14px] text-[#4A5C58] dark:text-[#A1A1A6] min-w-0">
          <a href="/" className={linkClass}>Home</a>
          <a href="/subjects.html" className={linkClass}>Courses</a>
          <a href="/simulators.html" className={linkClass}>Labs</a>
          <Link to="/compete" className={`${linkClass} ${competeActive ? 'font-medium text-[#0F1C1A] dark:text-[#EDEDED]' : ''}`}>Compete</Link>
          <Link to="/courses" className={linkClass}>Learn</Link>
          <Link to="/workshops" className={linkClass}>Workshops</Link>
          <Link to="/league" className={`${linkClass} ${location.pathname.startsWith('/league') || location.pathname.startsWith('/u/') ? 'font-medium text-[#0F1C1A] dark:text-[#EDEDED]' : ''}`}>League</Link>
          <Link to="/gigs" className={`${linkClass} ${location.pathname.startsWith('/gigs') ? 'font-medium text-[#0F1C1A] dark:text-[#EDEDED]' : ''}`}>Gigs</Link>
          {user && <Link to="/welcome" className={linkClass}>My plan</Link>}
          <div className="relative">
            <button type="button" className={linkClass} aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)}>More</button>
            {moreOpen && (
              <div className="absolute right-0 mt-2 w-44 rounded-xl border border-[#0F1C1A]/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D] p-2 shadow-lg">
                {user && <Link to="/my-courses" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">My courses</Link>}
                {user && <Link to="/profile/edit" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">My profile</Link>}
                {user && <Link to="/library" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">Library</Link>}
                {user && <Link to="/pro" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">Pro Pass</Link>}
                {user && <Link to="/verify" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">Verify student</Link>}
                <Link to="/contribute" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">Contribute</Link>
              </div>
            )}
          </div>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <GlobalSearch />
          <button type="button" onClick={() => cart?.setOpen(true)} className="relative w-8 h-8 rounded-[8px] bg-[#E8F0EE] dark:bg-[#1A2B27] flex items-center justify-center" aria-label="Open cart">
            <ShoppingBag className="w-4 h-4" />
            {cart?.items?.length > 0 && <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#0F766E] text-white text-[10px] leading-4">{cart.items.length}</span>}
          </button>
          <NotificationBell />
          <button type="button" onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))} className="w-8 h-8 rounded-[8px] bg-[#E8F0EE] dark:bg-[#1A2B27] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 flex items-center justify-center" aria-label="Toggle theme">
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <div className="hidden sm:flex items-center gap-2">
            {user ? (
              <>
                {isAdmin && (
                  <Link to="/admin" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] bg-[#B45309]/10 text-[#B45309] text-[13px] font-medium border border-[#B45309]/20">
                    <Shield className="w-4 h-4" /> Admin
                  </Link>
                )}
                <Link to="/dashboard" className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] bg-[#0F766E] text-white text-[13px] font-medium whitespace-nowrap">
                  <LayoutDashboard className="w-4 h-4" /> Dashboard
                </Link>
                <button type="button" onClick={handleLogout} className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B7C77] hover:text-[#DC2626]" aria-label="Sign out">
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="px-2 py-1.5 text-[14px] font-medium whitespace-nowrap">Sign in</Link>
                <Link to="/register" className="inline-flex items-center h-8 px-3 rounded-[8px] bg-[#0F766E] text-white text-[13px] font-medium">Register</Link>
              </>
            )}
          </div>
          <button type="button" onClick={() => setMobileMenuOpen((open) => !open)} className="lg:hidden w-9 h-9 rounded-[8px] bg-[#E8F0EE] dark:bg-[#1A2B27] flex items-center justify-center" aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}>
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 bg-[#FFFFFF] dark:bg-[#12201D] px-4 py-4 space-y-1 text-[14px]">
          <a href="/" className="block px-3 py-2 rounded-[8px]">Home</a>
          <a href="/subjects.html" className="block px-3 py-2 rounded-[8px]">Courses</a>
          <a href="/simulators.html" className="block px-3 py-2 rounded-[8px]">Labs</a>
          <Link to="/workshops" className="block px-3 py-2 rounded-[8px]">Workshops</Link>
          {user && <Link to="/welcome" className="block px-3 py-2 rounded-[8px]">My plan</Link>}
          {user && <Link to="/my-courses" className="block px-3 py-2 rounded-[8px]">My courses</Link>}
          {user && <Link to="/pro" className="block px-3 py-2 rounded-[8px]">Pro Pass</Link>}
          {user && <Link to="/verify" className="block px-3 py-2 rounded-[8px]">Verify student</Link>}
          <Link to="/contribute" className="block px-3 py-2 rounded-[8px]">Contribute</Link>
          <div className="pt-3 border-t flex flex-wrap gap-2">
            {user ? (
              <>
                {isAdmin && <Link to="/admin" className="h-9 px-3 inline-flex items-center rounded-[8px] bg-[#B45309]/10 text-[#B45309] text-[13px]">Admin</Link>}
                <button type="button" onClick={handleLogout} className="h-9 px-3 rounded-[8px] border text-[13px] text-[#DC2626]">Sign out</button>
              </>
            ) : (
              <Link to="/register" className="h-9 px-3 inline-flex items-center rounded-[8px] bg-[#0F766E] text-white text-[13px]">Register</Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
