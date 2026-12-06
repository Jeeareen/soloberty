'use client';

import React, { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { useAuth } from '../lib/hooks/useAuth';
import SolobertyLogo from './SolobertyLogo';
import {
  Settings as SettingsIcon,
  LogOut,
  LogIn,
  User as UserIcon,
  Bell,
  BellOff,
  Mail,
  Activity,
  Lock,
  Moon,
  Sun,
  Eye,
  EyeOff,
  Sparkles,
  Compass,
  MapPin,
  MessageSquare,
  Code2,
} from 'lucide-react';
import { useUnreadMessages } from '../hooks/useUnreadMessages';
import { useNotification } from '../lib/context/NotificationContext';

const MotionLink = motion.create(Link);

// MatchStack 3-Card Stack Icon for Feed tab (center card larger in middle, side cards masked behind)
const CardsStackIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <defs>
      <mask id="matchstack-center-mask">
        {/* White area shows side cards */}
        <rect x="0" y="0" width="24" height="24" fill="white" />
        {/* Black cutout erases side cards behind center card */}
        <rect x="6" y="2.5" width="12" height="19" rx="3" fill="black" stroke="black" strokeWidth="1.5" />
      </mask>
    </defs>

    {/* Left & Right background cards (masked to cut out center overlap) */}
    <g mask="url(#matchstack-center-mask)" opacity="0.55">
      <rect x="2.5" y="6" width="7.5" height="13" rx="1.8" />
      <rect x="14" y="6" width="7.5" height="13" rx="1.8" />
    </g>

    {/* Center card (prominent & clean in middle) */}
    <rect x="6.5" y="3" width="11" height="18" rx="2.5" strokeWidth="2.2" fill="currentColor" fillOpacity="0.15" />
  </svg>
);

export const Navbar: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { unreadCount } = useUnreadMessages();
  const { notificationsEnabled, toggleNotifications } = useNotification();
  const [menuOpen, setMenuOpen] = useState(false);
  const [showNotifLoginModal, setShowNotifLoginModal] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [devMode, setDevMode] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const userScope = user?.uid || 'guest';

  // Initialize & sync Dark Mode + Reduced Motion per user (user-dependent preferences)
  useEffect(() => {
    try {
      const storedTheme = localStorage.getItem(`soloberty_theme_${userScope}`);
      const isDark = storedTheme === 'dark';
      setDarkMode(isDark);
      if (isDark) {
        document.documentElement.classList.add('dark');
        document.body.classList.add('dark');
        localStorage.setItem('soloberty_theme', 'dark');
      } else {
        document.documentElement.classList.remove('dark');
        document.body.classList.remove('dark');
        localStorage.setItem('soloberty_theme', 'light');
      }

      const storedReduced =
        localStorage.getItem(`soloberty_reduced_motion_${userScope}`) === 'true';
      setReducedMotion(storedReduced);
      localStorage.setItem('soloberty_reduced_motion', String(storedReduced));
      window.dispatchEvent(
        new CustomEvent('soloberty_reduced_motion_change', { detail: storedReduced })
      );

      setDevMode(false);
      localStorage.removeItem('soloberty_dev_mode');
      window.dispatchEvent(
        new CustomEvent('soloberty_dev_mode_change', { detail: false })
      );
    } catch {
      // ignore storage errors
    }
  }, [userScope]);

  const toggleDevMode = () => {
    const next = !devMode;
    setDevMode(next);
    try {
      localStorage.setItem('soloberty_dev_mode', String(next));
      window.dispatchEvent(
        new CustomEvent('soloberty_dev_mode_change', { detail: next })
      );
    } catch {
      // ignore storage errors
    }
  };

  const toggleReducedMotion = () => {
    const next = !reducedMotion;
    setReducedMotion(next);
    try {
      localStorage.setItem(`soloberty_reduced_motion_${userScope}`, String(next));
      localStorage.setItem('soloberty_reduced_motion', String(next));
      window.dispatchEvent(
        new CustomEvent('soloberty_reduced_motion_change', { detail: next })
      );
    } catch {
      // ignore storage errors
    }
  };

  const toggleDarkMode = () => {
    const nextMode = !darkMode;
    setDarkMode(nextMode);
    if (nextMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
      localStorage.setItem(`soloberty_theme_${userScope}`, 'dark');
      localStorage.setItem('soloberty_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
      localStorage.setItem(`soloberty_theme_${userScope}`, 'light');
      localStorage.setItem('soloberty_theme', 'light');
    }
  };

  // Close dropdown menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close menu on route change
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Hide top navigation bar on standalone login page if needed
  if (pathname?.startsWith('/login')) {
    return null;
  }

  // Base navigation links with icons for mobile
  const baseItems = [
    { name: 'Feed', href: '/feed', icon: CardsStackIcon },
    { name: 'Discover', href: '/discover', icon: Compass },
    { name: 'Map', href: '/map', icon: MapPin },
    { name: 'Chat', href: '/chat', icon: MessageSquare },
  ];

  // Conditional tabs based on authentication status:
  // When NOT logged in: Show Login, hide Profile
  // When logged in or on authenticated pages: Show Profile, hide Login
  const showProfileTab = Boolean(user) || pathname === '/auth/changePassword';

  const authItem = showProfileTab
    ? { name: 'Profile', href: '/profile', icon: UserIcon }
    : { name: 'Login', href: '/auth/login', icon: LogIn };

  const navItems = [...baseItems, authItem];

  const handleLogout = async () => {
    try {
      setMenuOpen(false);
      await logout();
      router.push('/auth/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  return (
    <>
      {/* Top Header Navbar */}
      <header className="sticky top-0 z-50 w-screen max-w-none bg-[#007ABB] dark:bg-[#B8E7FF] shadow-md h-11 md:h-14 transition-colors duration-200">
        <div className="w-full flex items-center justify-between px-4 sm:px-8 h-full min-w-0 relative">
          {/* Brand Logo & Title (Left-aligned) */}
          <div className="flex items-center shrink-0">
            <Link
              href="/"
              className="flex items-center gap-1.5 md:gap-2 text-base md:text-xl font-heading font-extrabold text-white dark:text-slate-900 tracking-tight hover:opacity-90 transition-colors"
            >
              <SolobertyLogo className="w-6 h-6 md:w-7 md:h-7 fill-white dark:fill-slate-900" />
              Soloberty
            </Link>
          </div>

          {/* Desktop Navigation Links & Settings (Right-aligned via Flexbox ml-auto) */}
          <div className="flex items-center gap-2 sm:gap-4 h-full ml-auto">
            {/* Desktop Navigation Links (Hidden on Mobile) */}
            <nav className="hidden md:flex relative items-stretch px-2 sm:px-4 max-w-full min-w-0 h-full">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive =
                  pathname === item.href ||
                  (item.href === '/auth/login' && (pathname?.startsWith('/auth/login') || pathname?.startsWith('/auth/signup'))) ||
                  (item.href !== '/feed' && item.href !== '/auth/login' && pathname?.startsWith(item.href) && pathname !== '/auth/changePassword');
                const isAuthTab = item.name === 'Profile' || item.name === 'Login';
                return (
                  <MotionLink
                    key={item.href}
                    href={item.href}
                    aria-current={isActive ? 'page' : undefined}
                    scroll={false}
                    initial="rest"
                    whileHover="hover"
                    animate="rest"
                    className={`relative flex items-center justify-center gap-2 px-3 sm:px-5 my-1.5 h-[calc(100%-12px)] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 rounded-xl ${isAuthTab ? 'w-24 sm:w-28 text-center' : ''
                      } ${isActive
                        ? 'text-[#007ABB] dark:text-[#005E91] focus-visible:outline focus-visible:outline-2 focus-visible:outline-black focus-visible:-outline-offset-2'
                        : 'text-white dark:text-slate-900 hover:text-white dark:hover:text-slate-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white dark:focus-visible:outline-black focus-visible:-outline-offset-2'
                      }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="activeNavbarTab"
                        className="absolute inset-x-0 -inset-y-1.5 bg-[linear-gradient(to_right,rgba(255,255,255,0)_0%,rgba(255,255,255,0.45)_5%,rgba(255,255,255,0.75)_10%,rgba(255,255,255,0.92)_15%,rgba(255,255,255,1)_20%,rgba(255,255,255,1)_80%,rgba(255,255,255,0.92)_85%,rgba(255,255,255,0.75)_90%,rgba(255,255,255,0.45)_95%,rgba(255,255,255,0)_100%)] shadow-sm"
                        transition={{
                          type: 'spring',
                          stiffness: 500,
                          damping: 30,
                          mass: 0.7,
                        }}
                      />
                    )}
                    <motion.span
                      className="relative z-10 flex items-center gap-1.5 origin-center"
                      variants={{
                        rest: { scale: 1 },
                        hover: { scale: 1.08 },
                      }}
                      transition={{ type: 'tween', ease: 'easeOut', duration: 0.15 }}
                    >
                      <span className="relative inline-flex items-center justify-center">
                        {Icon && <Icon className="w-4 h-4 shrink-0" />}
                        {item.name === 'Chat' && unreadCount > 0 && (
                          <span
                            aria-label={`${unreadCount} unread messages`}
                            className="absolute -top-1.5 -right-1.5 w-2.5 h-2.5 bg-red-500 rounded-full ring-2 ring-white dark:ring-slate-900 opacity-100"
                          />
                        )}
                      </span>
                      <span>{item.name}</span>
                    </motion.span>
                  </MotionLink>
                );
              })}
            </nav>

            {/* Settings / Notification Button with 60-deg Counterclockwise Rotation */}
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-label="Settings and Notifications"
                aria-expanded={menuOpen}
                className="relative p-2 text-white dark:text-slate-900 hover:bg-white/15 dark:hover:bg-slate-900/15 rounded-xl transition-colors active:scale-95 flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white dark:focus-visible:ring-slate-900"
              >
                <motion.div
                  animate={{ rotate: menuOpen ? -60 : 0 }}
                  transition={{
                    type: 'spring',
                    stiffness: 300,
                    damping: 20,
                  }}
                  className="flex items-center justify-center"
                >
                  <SettingsIcon className="w-5 h-5" />
                </motion.div>
              </button>

              {/* Direct Settings Dropdown Menu */}
              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    data-settings-menu="true"
                    initial={{ opacity: 0, scale: 0.85, y: -10 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.85, y: -10 }}
                    transition={{
                      type: 'spring',
                      stiffness: 450,
                      damping: 28,
                    }}
                    style={{ transformOrigin: 'top right' }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        setMenuOpen(false);
                      }
                    }}
                    className="absolute top-full right-0 mt-2 w-64 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl p-3 z-50 text-slate-900 dark:text-white overflow-hidden space-y-2"
                  >
                    {/* Settings Title */}
                    <div className="px-2 pt-1 pb-1 flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                        Settings
                      </span>
                    </div>

                    {/* Mail Info Tile */}
                    <div className="p-3 bg-slate-50 dark:bg-slate-800/80 border border-slate-100 dark:border-slate-700/80 rounded-2xl flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-[#007ABB] dark:bg-[#B8E7FF] text-white dark:text-slate-900 flex items-center justify-center text-xs font-bold shrink-0 shadow-sm">
                        {user?.email?.[0]?.toUpperCase() || <Mail className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                          Mail Info
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {user?.email || 'Guest Explorer'}
                        </div>
                      </div>
                    </div>

                    {/* Notifications Toggle Tile */}
                    <button
                      onClick={() => {
                        if (!user) {
                          setMenuOpen(false);
                          setShowNotifLoginModal(true);
                          return;
                        }
                        toggleNotifications();
                      }}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100/80 dark:hover:bg-slate-800 border border-slate-100 dark:border-slate-700/80 rounded-2xl flex items-center justify-between transition-colors text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007ABB]"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="p-1.5 bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 rounded-xl">
                          {notificationsEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">Notifications</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {notificationsEnabled ? 'Enabled' : 'Disabled'}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors relative ${notificationsEnabled ? 'bg-[#007ABB] dark:bg-[#B8E7FF]' : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                      >
                        <motion.div
                          className="w-4 h-4 bg-white dark:bg-slate-900 rounded-full shadow-sm"
                          animate={{ x: notificationsEnabled ? 16 : 0 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                        />
                      </div>
                    </button>

                    {/* Dark Mode Toggle Tile */}
                    <button
                      onClick={toggleDarkMode}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100/80 dark:hover:bg-slate-800 border border-slate-100 dark:border-slate-700/80 rounded-2xl flex items-center justify-between transition-colors text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007ABB]"
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`p-1.5 rounded-xl ${darkMode
                              ? 'bg-purple-100 dark:bg-purple-950/60 text-[#CC5500] dark:text-[#FF8533]'
                              : 'bg-amber-100 dark:bg-amber-950/60 text-amber-500 dark:text-amber-400'
                            }`}
                        >
                          {darkMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">Dark Mode</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {darkMode ? 'Enabled' : 'Disabled'}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors relative ${darkMode ? 'bg-[#007ABB] dark:bg-[#B8E7FF]' : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                      >
                        <motion.div
                          className="w-4 h-4 bg-white dark:bg-slate-900 rounded-full shadow-sm"
                          animate={{ x: darkMode ? 16 : 0 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                        />
                      </div>
                    </button>

                    {/* Reduced Motion Toggle Tile */}
                    <button
                      onClick={toggleReducedMotion}
                      className="w-full p-3 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100/80 dark:hover:bg-slate-800 border border-slate-100 dark:border-slate-700/80 rounded-2xl flex items-center justify-between transition-colors text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007ABB]"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="p-1.5 bg-sky-100 dark:bg-sky-950/60 text-[#007ABB] dark:text-[#B8E7FF] rounded-xl">
                          {reducedMotion ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white">Reduced Motion</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {reducedMotion ? 'Animations disabled' : 'Animations enabled'}
                          </div>
                        </div>
                      </div>
                      <div
                        className={`w-9 h-5 rounded-full p-0.5 transition-colors relative ${reducedMotion ? 'bg-[#007ABB] dark:bg-[#B8E7FF]' : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                      >
                        <motion.div
                          className="w-4 h-4 bg-white dark:bg-slate-900 rounded-full shadow-sm"
                          animate={{ x: reducedMotion ? 16 : 0 }}
                          transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                        />
                      </div>
                    </button>

                    {/* Dev Mode Toggle hidden & disabled */}

                    {/* Dev-only Tools: Health Status & Motion Lab */}
                    {devMode && (
                      <>
                        {/* Health Status Tile */}
                        <Link
                          href="/health"
                          onClick={() => setMenuOpen(false)}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100/80 dark:hover:bg-slate-800 border border-slate-100 dark:border-slate-700/80 rounded-2xl flex items-center justify-between transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007ABB]"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="p-1.5 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-xl">
                              <Activity className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="text-xs font-bold text-slate-900 dark:text-white">System Health</div>
                              <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">Status: OK</div>
                            </div>
                          </div>
                          <span className="text-xs text-slate-400 font-bold">→</span>
                        </Link>

                        {/* FE-AA1 Assignment Lab Option */}
                        <Link
                          href="/demo/motion-button"
                          onClick={() => setMenuOpen(false)}
                          className="w-full p-3 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100/80 dark:hover:bg-slate-800 border border-slate-100 dark:border-slate-700/80 rounded-2xl flex items-center justify-between transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007ABB]"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="p-1.5 bg-yellow-100 dark:bg-yellow-950/50 text-yellow-500 dark:text-yellow-400 rounded-xl">
                              <Sparkles className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                Motion Lab
                                <span className="text-[9px] font-bold px-1.5 py-0.2 bg-slate-200/60 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-md">
                                  FE-AA1
                                </span>
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                5-State Micro-interactions
                              </div>
                            </div>
                          </div>
                          <span className="text-xs text-slate-400 font-bold">→</span>
                        </Link>
                      </>
                    )}

                    {/* Change Password Option */}
                    {user && (
                      <Link
                        href="/auth/changePassword"
                        onClick={() => setMenuOpen(false)}
                        className="w-full p-3 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100/80 dark:hover:bg-slate-800 border border-slate-100 dark:border-slate-700/80 rounded-2xl flex items-center justify-between transition-colors text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007ABB]"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="p-1.5 bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 rounded-xl">
                            <Lock className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white">Change Password</div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400">Security & Credentials</div>
                          </div>
                        </div>
                        <span className="text-xs text-slate-400 font-bold">→</span>
                      </Link>
                    )}

                    {/* Logout or Login button */}
                    {user ? (
                      <button
                        onClick={handleLogout}
                        className="w-full py-2.5 px-3 bg-rose-600 hover:bg-rose-500 active:scale-[0.98] text-white font-bold text-xs rounded-2xl shadow-md shadow-rose-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007ABB]"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Log Out</span>
                      </button>
                    ) : (
                      <Link
                        href="/auth/login"
                        onClick={() => setMenuOpen(false)}
                        className="w-full py-2.5 px-3 bg-[#007ABB] dark:bg-[#B8E7FF] hover:bg-[#0088CC] dark:hover:bg-[#99D8FF] active:scale-[0.98] text-white dark:text-slate-900 font-bold text-xs rounded-2xl shadow-md shadow-[#007ABB]/20 transition-all flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007ABB]"
                      >
                        <LogIn className="w-4 h-4" />
                        <span>Log In / Sign Up</span>
                      </Link>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (Visible only on screens < md) */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 w-screen max-w-none z-50 bg-[#007ABB]/95 dark:bg-[#0F172A]/95 backdrop-blur-lg border-t border-white/20 dark:border-slate-800/80 shadow-[0_-4px_20px_rgba(0,0,0,0.15)] px-3 py-1.5 flex items-center justify-around pb-[max(0.5rem,env(safe-area-inset-bottom))]"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href === '/auth/login' && (pathname?.startsWith('/auth/login') || pathname?.startsWith('/auth/signup'))) ||
            (item.href !== '/feed' && item.href !== '/auth/login' && pathname?.startsWith(item.href) && pathname !== '/auth/changePassword');

          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={item.href === '/chat' ? false : undefined}
              className={`relative flex flex-col items-center justify-center py-1 px-3.5 rounded-2xl text-[11px] font-extrabold transition-all active:scale-95 ${isActive
                  ? 'text-white dark:text-[#007ABB]'
                  : 'text-white/95 dark:text-slate-300 hover:text-white dark:hover:text-slate-100'
                }`}
            >
              {isActive && (
                <motion.div
                  layout="position"
                  layoutId="activeMobileTab"
                  className="absolute inset-0 bg-white/25 dark:bg-[#007ABB]/20 rounded-2xl -z-0"
                  transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                />
              )}
              <span className="relative inline-flex items-center justify-center mb-0.5">
                <Icon className="w-5 h-5 relative z-10" />
                {item.name === 'Chat' && unreadCount > 0 && (
                  <span
                    aria-label={`${unreadCount} unread messages`}
                    className="absolute -top-1 -right-1.5 w-2 h-2 bg-red-500 rounded-full ring-2 ring-white dark:ring-slate-900 opacity-100 z-20"
                  />
                )}
              </span>
              <span className="relative z-10 leading-none">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* Login Prompt Modal for Notifications */}
      <AnimatePresence>
        {showNotifLoginModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[2200] flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
            onClick={() => setShowNotifLoginModal(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 10 }}
              transition={{ type: 'spring', stiffness: 420, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 text-center space-y-4"
            >
              <div className="mx-auto w-12 h-12 rounded-2xl bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center">
                <Bell className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
                  Log in to enable notifications
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Sign in to your Soloberty account so we can send you message and event alerts.
                </p>
              </div>
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowNotifLoginModal(false)}
                  className="flex-1 py-2.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifLoginModal(false);
                    router.push('/auth/login');
                  }}
                  className="flex-1 py-2.5 px-4 rounded-2xl bg-[#007ABB] hover:bg-[#00669E] text-white text-xs font-extrabold shadow-md shadow-[#007ABB]/20 transition-all active:scale-95 cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Log In</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Navbar;
