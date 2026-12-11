import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Sun, Moon, LogOut, LayoutDashboard, Shield, Menu, X, ShoppingBag } from 'lucide-react';
import NotificationBell from './NotificationBell';
import { useCart } from '../portal/CartContext';

export default function Header() {
  const { user, profile, signOut } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const location = useLocation();
  const [theme, setTheme] = useState(localStorage.getItem('comp_theme') || 'light');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('comp_theme', theme);
  }, [theme]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  const handleLogout = async () => {
    try {
      await signOut();
      navigate('/login');
    } catch (err) {
      console.error('Logout error:', err.message);
    }
  };

  const isChallengesActive =
    location.pathname === '/' ||
    location.pathname.startsWith('/compete') ||
    (!['/leaderboard', '/login', '/register', '/dashboard', '/library', '/viewer', '/contribute', '/reset-password', '/courses', '/workshops', '/cart', '/classroom', '/my-courses', '/welcome'].includes(location.pathname) &&
      !location.pathname.startsWith('/admin'));
  const isLeaderboardActive = location.pathname === '/leaderboard';
  const isAdmin = Boolean(user?.labels?.includes('admin') || profile?.role === 'admin');

  return (
    <header className="sticky top-0 z-50 bg-[#FDFBF7] dark:bg-[#19191B] border-b border-[#1F1B16]/10 dark:border-[#EDEDED]/10 transition-colors duration-150">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">

        {/* Brand Mark & Wordmark */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <img
            src={`${import.meta.env.BASE_URL}iconi.png`}
            alt="Smart Classroom"
            className="w-7 h-7 object-contain rounded-[4px]"
          />
          <span className="font-semibold text-[16px] leading-none tracking-[-0.01em] text-[#1F1B16] dark:text-[#EDEDED]">
            SRLeague
          </span>
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center gap-1 text-[14px] text-[#5E554A] dark:text-[#A1A1A6]">
          <a
            href="/"
            className="px-2.5 py-2 rounded-[6px] hover:bg-[#EFE9DF] dark:hover:bg-[#232325] hover:text-[#1F1B16] dark:hover:text-[#EDEDED] transition-colors"
          >
            Home
          </a>
          <a
            href="/subjects.html"
            className="px-2.5 py-2 rounded-[6px] hover:bg-[#EFE9DF] dark:hover:bg-[#232325] hover:text-[#1F1B16] dark:hover:text-[#EDEDED] transition-colors"
          >
            Courses
          </a>
          <a
            href="/simulators.html"
            className="px-2.5 py-2 rounded-[6px] hover:bg-[#EFE9DF] dark:hover:bg-[#232325] hover:text-[#1F1B16] dark:hover:text-[#EDEDED] transition-colors"
          >
            Labs
          </a>
          <Link
            to="/compete"
            className={`relative px-2.5 py-2 rounded-[6px] transition-colors ${
              isChallengesActive
                ? 'font-medium text-[#1F1B16] dark:text-[#EDEDED] after:content-[""] after:absolute after:left-2.5 after:right-2.5 after:bottom-[-13px] after:h-[2px] after:bg-[#0F766E] dark:after:bg-[#2DD4BF]'
                : 'hover:bg-[#EFE9DF] dark:hover:bg-[#232325] hover:text-[#1F1B16] dark:hover:text-[#EDEDED]'
            }`}
          >
            Compete
          </Link>
          <Link
            to="/courses"
            className={`relative px-2.5 py-2 rounded-[6px] transition-colors ${
              location.pathname === '/courses' || location.pathname === '/classroom' || location.pathname === '/my-courses'
                ? 'font-medium text-[#1F1B16] dark:text-[#EDEDED]'
                : 'hover:bg-[#EFE9DF] dark:hover:bg-[#232325] hover:text-[#1F1B16] dark:hover:text-[#EDEDED]'
            }`}
          >
            Learn
          </Link>
          <Link
            to="/workshops"
            className={`relative px-2.5 py-2 rounded-[6px] transition-colors ${
              location.pathname === '/workshops'
                ? 'font-medium text-[#1F1B16] dark:text-[#EDEDED]'
                : 'hover:bg-[#EFE9DF] dark:hover:bg-[#232325] hover:text-[#1F1B16] dark:hover:text-[#EDEDED]'
            }`}
          >
            Workshops
          </Link>
          <Link
            to="/leaderboard"
            className={`relative px-2.5 py-2 rounded-[6px] transition-colors ${
              isLeaderboardActive
                ? 'font-medium text-[#1F1B16] dark:text-[#EDEDED] after:content-[""] after:absolute after:left-2.5 after:right-2.5 after:bottom-[-13px] after:h-[2px] after:bg-[#0F766E] dark:after:bg-[#2DD4BF]'
                : 'hover:bg-[#EFE9DF] dark:hover:bg-[#232325] hover:text-[#1F1B16] dark:hover:text-[#EDEDED]'
            }`}
          >
            Leaderboard
          </Link>
          {user && (
            <Link
              to="/welcome"
              className="px-2.5 py-2 rounded-[6px] hover:bg-[#EFE9DF] dark:hover:bg-[#232325] hover:text-[#1F1B16] dark:hover:text-[#EDEDED] transition-colors"
            >
              My plan
            </Link>
          )}
          {user && (
            <Link
              to="/my-courses"
              className="px-2.5 py-2 rounded-[6px] hover:bg-[#EFE9DF] dark:hover:bg-[#232325] hover:text-[#1F1B16] dark:hover:text-[#EDEDED] transition-colors"
            >
              My courses
            </Link>
          )}
          {user && (
            <Link
              to="/library"
              className="px-2.5 py-2 rounded-[6px] hover:bg-[#EFE9DF] dark:hover:bg-[#232325] hover:text-[#1F1B16] dark:hover:text-[#EDEDED] transition-colors"
            >
              Library
            </Link>
          )}
        </nav>

        {/* Controls */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => cart?.setOpen(true)}
            className="relative w-8 h-8 rounded-[8px] bg-[#EFE9DF] dark:bg-[#232325] flex items-center justify-center"
            aria-label="Open cart"
          >
            <ShoppingBag className="w-4 h-4" />
            {cart?.items?.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full bg-[#0F766E] text-white text-[10px] leading-4">{cart.items.length}</span>
            )}
          </button>
          <NotificationBell />
          <button
            onClick={toggleTheme}
            className="w-8 h-8 rounded-[8px] bg-[#EFE9DF] dark:bg-[#232325] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 text-[#5E554A] dark:text-[#A1A1A6] hover:text-[#1F1B16] dark:hover:text-[#EDEDED] flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Toggle theme"
          >
            {theme === 'light' ? <Moon className="w-4 h-4" strokeWidth={1.5} /> : <Sun className="w-4 h-4" strokeWidth={1.5} />}
          </button>

          {/* Desktop Auth Controls */}
          <div className="hidden sm:flex items-center gap-2.5">
            {user ? (
              <>
                {isAdmin && (
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] bg-[#B45309]/10 dark:bg-[#D97706]/15 text-[#B45309] dark:text-[#D97706] text-[13px] font-medium border border-[#B45309]/20 dark:border-[#D97706]/25 hover:bg-[#B45309]/15 transition-colors"
                  >
                    <Shield className="w-4 h-4" strokeWidth={1.5} />
                    Admin
                  </Link>
                )}

                <Link
                  to="/library"
                  className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-[8px] bg-[#0F766E] hover:bg-[#0D9488] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FDFBF7] dark:text-[#141415] text-[13px] font-medium transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4" strokeWidth={1.5} />
                  Dashboard
                </Link>

                <button
                  onClick={handleLogout}
                  className="w-8 h-8 rounded-[8px] hover:bg-[#EFE9DF] dark:hover:bg-[#232325] text-[#7B7266] dark:text-[#85858B] hover:text-[#DC2626] dark:hover:text-[#E5484D] flex items-center justify-center transition-colors cursor-pointer"
                  title="Sign out"
                  aria-label="Sign out"
                >
                  <LogOut className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-2.5 py-1.5 text-[14px] font-medium text-[#5E554A] dark:text-[#A1A1A6] hover:text-[#1F1B16] dark:hover:text-[#EDEDED] transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center h-8 px-3.5 rounded-[8px] bg-[#0F766E] hover:bg-[#0D9488] dark:bg-[#EDEDED] dark:hover:bg-[#D4D4D8] text-[#FDFBF7] dark:text-[#141415] text-[13px] font-medium transition-colors"
                >
                  Register
                </Link>
              </>
            )}
          </div>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMobileMenuOpen(prev => !prev)}
            className="md:hidden w-9 h-9 rounded-[8px] bg-[#EFE9DF] dark:bg-[#232325] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 text-[#1F1B16] dark:text-[#EDEDED] flex items-center justify-center cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          >
            {mobileMenuOpen ? <X className="w-4 h-4" strokeWidth={1.5} /> : <Menu className="w-4 h-4" strokeWidth={1.5} />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#1F1B16]/10 dark:border-[#EDEDED]/10 bg-[#FDFBF7] dark:bg-[#19191B] px-4 py-4 space-y-2">
          <div className="flex flex-col space-y-1 text-[14px]">
            <a href="/" className="px-3 py-2 rounded-[8px] text-[#5E554A] dark:text-[#A1A1A6] hover:bg-[#EFE9DF] dark:hover:bg-[#232325]">Home</a>
            <a href="/subjects.html" className="px-3 py-2 rounded-[8px] text-[#5E554A] dark:text-[#A1A1A6] hover:bg-[#EFE9DF] dark:hover:bg-[#232325]">Courses</a>
            <a href="/simulators.html" className="px-3 py-2 rounded-[8px] text-[#5E554A] dark:text-[#A1A1A6] hover:bg-[#EFE9DF] dark:hover:bg-[#232325]">Labs</a>
            <Link to="/compete" className={`px-3 py-2 rounded-[8px] ${isChallengesActive ? 'bg-[#EFE9DF] dark:bg-[#232325] font-medium text-[#1F1B16] dark:text-[#EDEDED]' : 'text-[#5E554A] dark:text-[#A1A1A6]'}`}>Compete</Link>
            <Link to="/courses" className="px-3 py-2 rounded-[8px] text-[#5E554A] dark:text-[#A1A1A6]">Learn</Link>
            <Link to="/workshops" className="px-3 py-2 rounded-[8px] text-[#5E554A] dark:text-[#A1A1A6]">Workshops</Link>
            <Link to="/leaderboard" className={`px-3 py-2 rounded-[8px] ${isLeaderboardActive ? 'bg-[#EFE9DF] dark:bg-[#232325] font-medium text-[#1F1B16] dark:text-[#EDEDED]' : 'text-[#5E554A] dark:text-[#A1A1A6]'}`}>Leaderboard</Link>
            {user && <Link to="/welcome" className="px-3 py-2 rounded-[8px] text-[#5E554A] dark:text-[#A1A1A6]">My plan</Link>}
            {user && <Link to="/my-courses" className="px-3 py-2 rounded-[8px] text-[#5E554A] dark:text-[#A1A1A6]">My courses</Link>}
            {user && <Link to="/library" className="px-3 py-2 rounded-[8px] text-[#5E554A] dark:text-[#A1A1A6]">Library</Link>}
          </div>

          <div className="pt-3 border-t border-[#1F1B16]/10 dark:border-[#EDEDED]/10 flex flex-wrap items-center gap-2">
            {user ? (
              <>
                {isAdmin && (
                  <Link to="/admin" className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] bg-[#B45309]/10 text-[#B45309] dark:text-[#D97706] text-[13px] font-medium">
                    <Shield className="w-4 h-4" strokeWidth={1.5} /> Admin
                  </Link>
                )}
                <Link to="/library" className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[8px] bg-[#0F766E] dark:bg-[#EDEDED] text-[#FDFBF7] dark:text-[#141415] text-[13px] font-medium">
                  <LayoutDashboard className="w-4 h-4" strokeWidth={1.5} /> Dashboard
                </Link>
                <button onClick={handleLogout} className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[8px] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 text-[13px] text-[#DC2626] dark:text-[#E5484D]">
                  <LogOut className="w-4 h-4" strokeWidth={1.5} /> Sign out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="h-9 px-3.5 inline-flex items-center rounded-[8px] border border-[#1F1B16]/10 dark:border-[#EDEDED]/10 text-[13px] font-medium text-[#1F1B16] dark:text-[#EDEDED]">
                  Sign in
                </Link>
                <Link to="/register" className="h-9 px-3.5 inline-flex items-center rounded-[8px] bg-[#0F766E] dark:bg-[#EDEDED] text-[#FDFBF7] dark:text-[#141415] text-[13px] font-medium">
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
