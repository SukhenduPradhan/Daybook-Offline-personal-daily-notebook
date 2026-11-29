import React from 'react';
import {
  Calendar,
  CheckSquare,
  FileText,
  Keyboard,
  Moon,
  Search,
  Sun,
  SunMedium,
} from 'lucide-react';
import type { NavSection } from '../types/notebook';
import type { ThemeMode } from '../hooks/useTheme';
import { PWAInstallButton } from './PWAInstallButton';

interface NavigationProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenCommandPalette: () => void;
  onOpenShortcuts: () => void;
  counts: {
    todayPending: number;
    notesCount: number;
    activeTasks: number;
    upcomingReminders: number;
  };
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  shortcut: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'today', label: 'Today', shortcut: '1', icon: SunMedium },
  { id: 'notes', label: 'Notes', shortcut: '2', icon: FileText },
  { id: 'tasks', label: 'Tasks', shortcut: '3', icon: CheckSquare },
  { id: 'calendar', label: 'Calendar', shortcut: '4', icon: Calendar },
];

export const DesktopSidebar: React.FC<NavigationProps> = ({
  activeSection,
  onSelectSection,
  theme,
  onToggleTheme,
  onOpenCommandPalette,
  onOpenShortcuts,
  counts,
}) => {
  const getCount = (id: NavSection): number => {
    switch (id) {
      case 'today':
        return counts.todayPending;
      case 'notes':
        return counts.notesCount;
      case 'tasks':
        return counts.activeTasks;
      case 'calendar':
        return counts.upcomingReminders;
    }
  };

  return (
    <aside
      aria-label="Primary navigation"
      className="hidden md:flex md:flex-col md:w-64 lg:w-68 shrink-0 border-r border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950 h-screen sticky top-0 select-none"
    >
      {/* Brand Wordmark */}
      <div className="px-6 pt-6 pb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onSelectSection('today')}
          className="text-xl font-bold font-display tracking-tight text-zinc-950 dark:text-zinc-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 rounded"
        >
          Daybook
        </button>
      </div>

      {/* Quick Search / Command Trigger */}
      <div className="px-4 pb-4">
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="w-full min-h-[40px] px-3 py-2 flex items-center justify-between gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-zinc-500 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-zinc-700 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2 truncate">
            <Search className="w-4 h-4 shrink-0" />
            <span className="truncate">Search or jump...</span>
          </span>
          <kbd className="font-mono text-[11px] text-zinc-400 dark:text-zinc-500 whitespace-nowrap shrink-0 tabular-nums">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Primary Section Links */}
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          const count = getCount(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`w-full min-h-[42px] px-3 py-2 rounded-lg flex items-center justify-between gap-3 text-sm font-medium transition-colors cursor-pointer ${
                active
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-900 hover:text-zinc-950 dark:hover:text-zinc-100'
              }`}
            >
              <span className="flex items-center gap-3 whitespace-nowrap shrink-0">
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{item.label}</span>
              </span>
              <span
                className={`font-mono text-xs tabular-nums whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-zinc-300 dark:text-zinc-600'
                    : 'text-zinc-400 dark:text-zinc-500'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Footer Utilities */}
      <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
        <PWAInstallButton />

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onToggleTheme}
            className="flex-1 min-h-[40px] px-3 py-2 rounded-lg flex items-center justify-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 shrink-0" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 shrink-0" />
                <span>Dark</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenShortcuts}
            className="min-h-[40px] min-w-[40px] px-3 py-2 rounded-lg flex items-center justify-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-900 hover:text-zinc-950 dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
          >
            <Keyboard className="w-4 h-4 shrink-0" />
            <span className="font-mono">?</span>
          </button>
        </div>

        <p className="px-1 pt-1 text-[11px] text-zinc-400 dark:text-zinc-500 truncate">
          Stored locally in IndexedDB
        </p>
      </div>
    </aside>
  );
};

export const MobileTopBar: React.FC<{
  activeSection: NavSection;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenCommandPalette: () => void;
}> = ({ activeSection, theme, onToggleTheme, onOpenCommandPalette }) => {
  const sectionTitles: Record<NavSection, string> = {
    today: 'Daybook',
    notes: 'Notes',
    tasks: 'Tasks',
    calendar: 'Calendar',
  };

  return (
    <header className="md:hidden flex items-center justify-between gap-3 px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
      <span className="text-lg font-bold font-display tracking-tight text-zinc-950 dark:text-zinc-50 whitespace-nowrap shrink-0">
        {sectionTitles[activeSection]}
      </span>

      <div className="flex items-center gap-1 shrink-0">
        <PWAInstallButton compact />
        <button
          type="button"
          onClick={onOpenCommandPalette}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
          aria-label="Search notebook"
        >
          <Search className="w-5 h-5" />
        </button>
        <button
          type="button"
          onClick={onToggleTheme}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
        </button>
      </div>
    </header>
  );
};

export const MobileBottomNav: React.FC<{
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
}> = ({ activeSection, onSelectSection }) => {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-zinc-200 dark:border-zinc-800 bg-white/95 dark:bg-zinc-950/95 backdrop-blur-md pb-safe"
    >
      <div className="grid grid-cols-4 h-16">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-zinc-500 dark:text-zinc-400 active:text-zinc-900 dark:active:text-zinc-100'
              }`}
            >
              <Icon className="w-[21px] h-[21px]" />
              <span className="text-[11px] font-medium leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
