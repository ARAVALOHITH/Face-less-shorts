import { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  Clapperboard,
  FolderKanban,
  LayoutDashboard,
  Lightbulb,
  Settings,
  Tags,
  X,
} from 'lucide-react';
import { cn } from '../../utils/cn';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/topics', label: 'Topics', icon: Lightbulb },
  { to: '/pipeline', label: 'Content Pipeline', icon: FolderKanban },
  { to: '/categories', label: 'Categories', icon: Tags },
  { to: '/settings', label: 'Settings', icon: Settings },
];

function SidebarNav({ onNavigate }) {
  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-200">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-xs">
            <Clapperboard className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <span className="block text-sm font-semibold tracking-tight text-white">
              StudioFlow
            </span>
            <span className="block text-[11px] text-slate-400">
              Video Automation
            </span>
          </div>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Primary navigation */}
      <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3 py-4">
        <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Workspace
        </p>
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                isActive
                  ? 'bg-indigo-600/15 text-white ring-1 ring-inset ring-indigo-500/30'
                  : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  aria-hidden="true"
                  className={cn(
                    'h-4.5 w-4.5 shrink-0 transition-colors',
                    isActive ? 'text-indigo-400' : 'text-slate-500 group-hover:text-slate-300'
                  )}
                />
                <span className="truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer workspace status */}
      <div className="border-t border-slate-800/80 p-4">
        <div className="rounded-lg bg-slate-900/90 p-3 ring-1 ring-slate-800">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-200">StudioFlow</span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
              Active
            </span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
            Multi-category content pipeline & workspace studio.
          </p>
        </div>
      </div>
    </div>
  );
}

export function Sidebar({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-60">
        <SidebarNav />
      </aside>

      {/* Mobile slide-over drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-10 w-64 max-w-[80vw] shadow-2xl">
            <SidebarNav onNavigate={onClose} />
          </div>
        </div>
      )}
    </>
  );
}
