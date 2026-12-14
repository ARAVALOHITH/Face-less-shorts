import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../app/useAuth';

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'SF';
}

export function Topbar({ onOpenMobileMenu }) {
  const { user, workspace, logout, logoutAll } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const menuRef = useRef(null);

  useEffect(() => {
    if (location.pathname === '/pipeline') {
      const params = new URLSearchParams(location.search);
      setSearchTerm(params.get('search') || '');
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    }
    function handleEscape(event) {
      if (event.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  function handleSearchSubmit(event) {
    event.preventDefault();
    const trimmed = searchTerm.trim();
    const nextParams =
      location.pathname === '/pipeline'
        ? new URLSearchParams(location.search)
        : new URLSearchParams();

    if (trimmed) {
      nextParams.set('search', trimmed);
    } else {
      nextParams.delete('search');
    }
    nextParams.set('page', '1');
    navigate(`/pipeline?${nextParams.toString()}`);
  }

  const workspaceName = workspace?.name || 'Personal Studio';
  const userName = user?.name || 'Creator';
  const userRole = user?.role || 'owner';

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200/90 bg-white/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden cursor-pointer"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        {/* Workspace context pill */}
        <div className="flex items-center gap-2 rounded-lg border border-slate-200/90 bg-slate-50/80 px-2.5 py-1.5 text-xs font-medium text-slate-700">
          <Building2 className="h-3.5 w-3.5 text-indigo-600 shrink-0" aria-hidden="true" />
          <span className="truncate max-w-[140px] sm:max-w-[200px]">{workspaceName}</span>
        </div>
      </div>

      {/* Right controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        <form onSubmit={handleSearchSubmit} className="relative hidden md:block">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            aria-label="Search pipeline content"
            placeholder="Search pipeline..."
            className="h-9 w-56 rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-2 focus:outline-indigo-500/20 lg:w-64"
          />
        </form>

        {/* User session menu */}
        <div ref={menuRef} className="relative border-l border-slate-200 pl-2.5 sm:pl-3">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="flex items-center gap-2.5 rounded-lg p-1 text-left hover:bg-slate-100/80 cursor-pointer"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
              {getInitials(userName)}
            </div>
            <div className="hidden sm:block leading-tight">
              <p className="text-xs font-semibold text-slate-900 max-w-[120px] truncate">
                {userName}
              </p>
              <p className="text-[11px] capitalize text-slate-500">{userRole}</p>
            </div>
            <ChevronDown className="hidden h-3.5 w-3.5 text-slate-400 sm:block" aria-hidden="true" />
          </button>

          {menuOpen && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg"
            >
              <div className="border-b border-slate-100 px-3 py-2">
                <p className="text-xs font-semibold text-slate-900 truncate">{userName}</p>
                <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
              </div>

              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  setMenuOpen(false);
                  await logout();
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                Sign out
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={async () => {
                  setMenuOpen(false);
                  await logoutAll();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Sign out all devices
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
