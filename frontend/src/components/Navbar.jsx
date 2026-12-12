import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { cn } from '../lib/cn.js';
import { useAuth } from '../context/AuthContext.jsx';
import { buttonStyles } from './ui/Button.jsx';
import Logo from './Logo.jsx';
import Avatar from './ui/Avatar.jsx';
import { BellIcon, PlusIcon } from './ui/Icons.jsx';
import client from '../api/client.js';

const PUBLIC_LINKS = [
  { to: '/ideas', label: 'Explore Ideas' },
  { to: '/projects', label: 'Explore Projects' },
  { to: '/community', label: 'Community' },
  { to: '/collaborators', label: 'Find Collaborators' },
  { to: '/events', label: 'Events' },
];

const AUTH_LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/ideas', label: 'Ideas' },
  { to: '/projects', label: 'Projects' },
  { to: '/community', label: 'Community' },
  { to: '/collaborators', label: 'Collaborators' },
  { to: '/events', label: 'Events' },
  { to: '/workspace', label: 'My Workspace' },
];

export default function Navbar() {
  const { user, authLoading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const menuButtonRef = useRef(null);
  const headerRef = useRef(null);
  const userMenuRef = useRef(null);
  const { pathname } = useLocation();

  const links = user ? AUTH_LINKS : PUBLIC_LINKS;

  const linkClass = ({ isActive }) =>
    cn(
      'inline-flex min-h-9 items-center rounded-lg px-2.5 xl:px-3 py-1.5 text-sm font-medium transition-colors whitespace-nowrap',
      isActive ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    );

  useEffect(() => {
    setOpen(false);
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    let cancelled = false;
    const loadUnread = () => {
      client
        .get('/notifications', { params: { limit: 1 } })
        .then((res) => {
          if (!cancelled) setUnreadCount(res.data.data?.unreadCount ?? 0);
        })
        .catch(() => {});
    };
    loadUnread();
    const onNotificationsUpdated = (e) => {
      if (typeof e?.detail?.unreadCount === 'number') {
        setUnreadCount(e.detail.unreadCount);
      } else {
        loadUnread();
      }
    };
    window.addEventListener('notifications:updated', onNotificationsUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener('notifications:updated', onNotificationsUpdated);
    };
  }, [user, pathname]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const onPointerDown = (event) => {
      if (!headerRef.current?.contains(event.target)) setOpen(false);
      if (!userMenuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  return (
    <header ref={headerRef} className="safe-top sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <nav className="container-page flex h-16 items-center justify-between gap-3" aria-label="Primary navigation">
        <div className="flex items-center gap-6">
          <Logo />
          <div className="hidden items-center gap-0.5 lg:flex">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} className={linkClass}>
                {link.label}
              </NavLink>
            ))}
          </div>
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          {authLoading ? (
            <span className="h-9 w-28 animate-pulse rounded-xl bg-slate-100" role="status" aria-label="Loading account" />
          ) : !user ? (
            <>
              <Link to="/login" className={buttonStyles({ variant: 'ghost', size: 'sm' })}>
                Sign in
              </Link>
              <Link to="/register" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
                Get started
              </Link>
            </>
          ) : (
            <>
              <Link to="/ideas/submit" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
                <PlusIcon className="size-4" />
                <span>Share Idea</span>
              </Link>

              <Link
                to="/notifications"
                aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
                className="relative inline-flex size-9 items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <BellIcon className="size-5" />
                {unreadCount > 0 && (
                  <span className="absolute right-1 top-1 flex min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold leading-4 text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              <div ref={userMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="inline-flex items-center gap-2 rounded-xl py-1 pl-1 pr-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
                >
                  <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                  <span className="max-w-[110px] truncate">{user.name?.split(' ')[0]}</span>
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 rounded-2xl bg-white p-1.5 shadow-lg ring-1 ring-slate-200/90"
                  >
                    <div className="border-b border-slate-100 px-3 py-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
                      <p className="truncate text-xs text-slate-500">@{user.username || 'builder'}</p>
                    </div>
                    <div className="py-1">
                      <Link to="/profile" role="menuitem" className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                        My Profile
                      </Link>
                      <Link to="/workspace" role="menuitem" className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                        My Workspace
                      </Link>
                      <Link to="/settings" role="menuitem" className="block rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
                        Settings
                      </Link>
                      {user.role === 'ADMIN' && (
                        <Link to="/admin" role="menuitem" className="block rounded-lg px-3 py-2 text-sm font-semibold text-blue-600 hover:bg-blue-50">
                          Admin Console
                        </Link>
                      )}
                    </div>
                    <div className="border-t border-slate-100 pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          logout();
                        }}
                        className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                      >
                        Log out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          {user && (
            <Link
              to="/notifications"
              aria-label="Notifications"
              className="relative inline-flex size-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
            >
              <BellIcon className="size-5" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-bold leading-4 text-white">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
          )}
          <button
            ref={menuButtonRef}
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
            aria-controls="mobile-navigation"
            aria-expanded={open}
          >
            <svg className="size-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {open ? (
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
              )}
            </svg>
          </button>
        </div>
      </nav>

      {open && (
        <div
          id="mobile-navigation"
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-slate-100 bg-white px-4 pb-5 shadow-lg lg:hidden"
          role="region"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-1 pt-3">
            {links.map((link) => (
              <NavLink key={link.to} to={link.to} className={linkClass} onClick={() => setOpen(false)}>
                {link.label}
              </NavLink>
            ))}
            {user ? (
              <>
                <NavLink to="/profile" className={linkClass} onClick={() => setOpen(false)}>My Profile</NavLink>
                <NavLink to="/settings" className={linkClass} onClick={() => setOpen(false)}>Settings</NavLink>
                {user.role === 'ADMIN' && (
                  <NavLink to="/admin" className={linkClass} onClick={() => setOpen(false)}>Admin Console</NavLink>
                )}
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                  <Link to="/ideas/submit" onClick={() => setOpen(false)} className={buttonStyles({ size: 'sm', className: 'w-full' })}>
                    Share Idea
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      logout();
                    }}
                    className={buttonStyles({ variant: 'secondary', size: 'sm', className: 'w-full' })}
                  >
                    Log out
                  </button>
                </div>
              </>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                <Link to="/login" onClick={() => setOpen(false)} className={buttonStyles({ variant: 'secondary', size: 'sm', className: 'w-full' })}>
                  Sign in
                </Link>
                <Link to="/register" onClick={() => setOpen(false)} className={buttonStyles({ size: 'sm', className: 'w-full' })}>
                  Get started
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
