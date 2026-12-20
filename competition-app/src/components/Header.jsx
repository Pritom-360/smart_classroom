import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Sun, Moon, LogOut, LayoutDashboard, Shield, Menu, X, ShoppingBag } from 'lucide-react';
import NotificationBell from './NotificationBell';
import GlobalSearch from './GlobalSearch';
import { useCart } from '../portal/CartContext';
import { readTheme, writeTheme } from '../lib/theme';

const linkClass = 'px-2.5 py-2 rounded-[6px] whitespace-nowrap hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27] hover:text-[#0F1C1A] dark:hover:text-[#EDEDED] transition-colors';

export default function Header() {
  const { user, signOut } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [theme, setTheme] = useState(readTheme);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const isAdminArea = location.pathname.startsWith('/admin');
  const isViewer = location.pathname.startsWith('/viewer');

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

  const isAdmin = Boolean(user?.labels?.includes('admin'));
  const path = location.pathname;
  const active = (match) => (match ? 'font-medium text-[#0F1C1A] dark:text-[#EDEDED]' : '');

  if (isAdminArea) {
    return (
      <header className="sticky top-0 z-50 bg-[#FFFFFF]/90 dark:bg-[#12201D]/90 backdrop-blur-md border-b border-[#0F1C1A]/8 dark:border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <a href="/" className="flex items-center gap-2.5 shrink-0">
              <img src={`${import.meta.env.BASE_URL}srleague.png?v=2`} alt="SRLeague" className="w-7 h-7 object-contain rounded-[4px]" />
              <span className="font-semibold text-[16px] leading-none tracking-[-0.01em] text-[#0F1C1A] dark:text-[#EDEDED]">SRLeague</span>
            </a>
            <span className="hidden sm:inline-flex h-7 px-2.5 items-center rounded-full bg-[#B45309]/10 text-[#B45309] text-[12px] font-medium">Admin OS</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a href="/" className="hidden sm:inline-flex h-8 px-3 items-center rounded-[8px] text-[13px] text-[#4A5C58] hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">View site</a>
            <button type="button" onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))} className="w-8 h-8 rounded-[8px] bg-[#E8F0EE] dark:bg-[#1A2B27] border border-[#0F1C1A]/8 dark:border-white/10 flex items-center justify-center" aria-label="Toggle theme">
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <Link to="/dashboard" className="hidden sm:inline-flex items-center h-8 px-3 rounded-[8px] bg-[#0F766E] text-white text-[13px] font-medium">Dashboard</Link>
            <button type="button" onClick={handleLogout} className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B7C77] hover:text-[#DC2626]" aria-label="Sign out">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>
    );
  }

  if (isViewer) return null;

  const moreLinks = (
    <>
      <Link to="/courses" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">Learn</Link>
      <Link to="/workshops" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">Workshops</Link>
      <Link to="/welcome" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">My Plan</Link>
      <a href="/products.html" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">Tools</a>
      <a href="/contributions.html" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">Contributors</a>
      <a href="/donation.html" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">Support</a>
      <a href="/about.html" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">About</a>
      <a href="/contact.html" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">Contact</a>
      <a href="https://ewu-studentsdesk.vercel.app/" target="_blank" rel="noopener noreferrer" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">EWU Desk</a>
      {user && <Link to="/my-courses" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">My Courses</Link>}
      {user && <Link to="/library" className="block px-3 py-2 rounded-lg hover:bg-[#E8F0EE] dark:hover:bg-[#1A2B27]">Library</Link>}
    </>
  );

  return (
    <header className="sticky top-0 z-50 bg-[#FFFFFF]/90 dark:bg-[#12201D]/90 backdrop-blur-md border-b border-[#0F1C1A]/10 dark:border-[#EDEDED]/10">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-16 flex items-center gap-3">
        <a href="/" className="flex items-center gap-2.5 shrink-0">
          <img src={`${import.meta.env.BASE_URL}srleague.png?v=2`} alt="SRLeague" className="w-7 h-7 object-contain rounded-[4px]" />
          <span className="font-semibold text-[16px] leading-none tracking-[-0.01em] text-[#0F1C1A] dark:text-[#EDEDED]">SRLeague</span>
        </a>

        <nav className="hidden min-[961px]:flex items-center gap-0.5 text-[14px] text-[#4A5C58] dark:text-[#A1A1A6] min-w-0 flex-1 justify-end">
          <a href="/subjects.html" className={linkClass}>Courses</a>
          <a href="/simulators.html" className={linkClass}>Labs</a>
          <Link to="/microjobs" className={`${linkClass} ${active(path.startsWith('/microjobs') || path.startsWith('/gigs'))}`}>Microjobs</Link>
          <Link to="/league" className={`${linkClass} ${active(path.startsWith('/league') || path.startsWith('/u/'))}`}>League</Link>
          <Link to="/compete" className={`${linkClass} ${active(path === '/' || path.startsWith('/compete'))}`}>Compete</Link>
          <div className="relative">
            <button type="button" className={linkClass} aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)}>More ▾</button>
            {moreOpen && (
              <div className="absolute right-0 mt-2 w-48 rounded-xl border border-[#0F1C1A]/10 dark:border-white/10 bg-[#FFFFFF] dark:bg-[#12201D] p-2 shadow-lg z-50">
                {moreLinks}
              </div>
            )}
          </div>
        </nav>

        <div className="flex items-center gap-2 shrink-0 ml-auto min-[961px]:ml-0">
          <GlobalSearch />
          <button type="button" onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))} className="w-8 h-8 rounded-[8px] bg-[#E8F0EE] dark:bg-[#1A2B27] border border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 flex items-center justify-center" aria-label="Toggle theme">
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          {user && (
            <>
              <button type="button" onClick={() => cart?.setOpen(true)} className="relative w-8 h-8 rounded-[8px] bg-[#E8F0EE] dark:bg-[#1A2B27] flex items-center justify-center" aria-label="Open cart">
                <ShoppingBag className="w-4 h-4" />
                {cart?.items?.length > 0 && <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#0F766E] text-white text-[10px] leading-4">{cart.items.length}</span>}
              </button>
              <NotificationBell />
            </>
          )}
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
                <Link to="/register" className="inline-flex items-center h-8 px-3 rounded-[8px] bg-[#0F766E] text-white text-[13px] font-medium">Join free</Link>
              </>
            )}
          </div>
          <button type="button" onClick={() => setMobileMenuOpen((open) => !open)} className="min-[961px]:hidden w-9 h-9 rounded-[8px] bg-[#E8F0EE] dark:bg-[#1A2B27] flex items-center justify-center" aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}>
            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="min-[961px]:hidden border-t border-[#0F1C1A]/10 dark:border-[#EDEDED]/10 bg-[#FFFFFF] dark:bg-[#12201D] px-4 py-4 space-y-1 text-[14px]">
          <a href="/subjects.html" className="block px-3 py-2 rounded-[8px]">Courses</a>
          <a href="/simulators.html" className="block px-3 py-2 rounded-[8px]">Labs</a>
          <Link to="/microjobs" className="block px-3 py-2 rounded-[8px]">Microjobs</Link>
          <Link to="/league" className="block px-3 py-2 rounded-[8px]">League</Link>
          <Link to="/compete" className="block px-3 py-2 rounded-[8px]">Compete</Link>
          <Link to="/courses" className="block px-3 py-2 rounded-[8px]">Learn</Link>
          <Link to="/workshops" className="block px-3 py-2 rounded-[8px]">Workshops</Link>
          <Link to="/welcome" className="block px-3 py-2 rounded-[8px]">My Plan</Link>
          <a href="/products.html" className="block px-3 py-2 rounded-[8px]">Tools</a>
          <a href="/contributions.html" className="block px-3 py-2 rounded-[8px]">Contributors</a>
          <a href="/donation.html" className="block px-3 py-2 rounded-[8px]">Support</a>
          <a href="/about.html" className="block px-3 py-2 rounded-[8px]">About</a>
          <a href="/contact.html" className="block px-3 py-2 rounded-[8px]">Contact</a>
          <a href="https://ewu-studentsdesk.vercel.app/" target="_blank" rel="noopener noreferrer" className="block px-3 py-2 rounded-[8px]">EWU Desk</a>
          {user && <Link to="/my-courses" className="block px-3 py-2 rounded-[8px]">My Courses</Link>}
          {user && <Link to="/library" className="block px-3 py-2 rounded-[8px]">Library</Link>}
          <div className="pt-3 border-t flex flex-wrap gap-2">
            {user ? (
              <>
                {isAdmin && <Link to="/admin" className="h-9 px-3 inline-flex items-center rounded-[8px] bg-[#B45309]/10 text-[#B45309] text-[13px]">Admin</Link>}
                <Link to="/dashboard" className="h-9 px-3 inline-flex items-center rounded-[8px] bg-[#0F766E] text-white text-[13px]">Dashboard</Link>
                <button type="button" onClick={handleLogout} className="h-9 px-3 rounded-[8px] border text-[13px] text-[#DC2626]">Sign out</button>
              </>
            ) : (
              <>
                <Link to="/login" className="h-9 px-3 inline-flex items-center rounded-[8px] border text-[13px]">Sign in</Link>
                <Link to="/register" className="h-9 px-3 inline-flex items-center rounded-[8px] bg-[#0F766E] text-white text-[13px]">Join free</Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
