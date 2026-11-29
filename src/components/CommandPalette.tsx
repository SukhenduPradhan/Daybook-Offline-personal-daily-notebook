import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckSquare,
  FileText,
  Moon,
  Plus,
  Search,
  Sun,
  SunMedium,
  X,
} from 'lucide-react';
import type { NavSection, Note, Reminder, Task } from '../types/notebook';
import type { ThemeMode } from '../hooks/useTheme';
import { formatShortDate, formatTime12h } from '../utils/dateUtils';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  notes: Note[];
  tasks: Task[];
  reminders: Reminder[];
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigate: (section: NavSection) => void;
  onOpenNote: (noteId: string) => void;
  onCreateNote: () => void;
  onJumpToDate: (dateKey: string) => void;
}

interface PaletteResult {
  id: string;
  group: 'Actions' | 'Notes' | 'Tasks' | 'Reminders';
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  notes,
  tasks,
  reminders,
  theme,
  onToggleTheme,
  onNavigate,
  onOpenNote,
  onCreateNote,
  onJumpToDate,
}) => {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo<PaletteResult[]>(() => {
    const q = query.trim().toLowerCase();

    const quickActions: PaletteResult[] = [
      {
        id: 'act_new_note',
        group: 'Actions',
        title: 'Create new note',
        subtitle: 'Open a blank note in the editor',
        icon: Plus,
        onSelect: () => {
          onCreateNote();
          onClose();
        },
      },
      {
        id: 'act_today',
        group: 'Actions',
        title: 'Go to Today dashboard',
        subtitle: 'Shortcut 1',
        icon: SunMedium,
        onSelect: () => {
          onNavigate('today');
          onClose();
        },
      },
      {
        id: 'act_notes',
        group: 'Actions',
        title: 'Go to Rich Notes',
        subtitle: 'Shortcut 2',
        icon: FileText,
        onSelect: () => {
          onNavigate('notes');
          onClose();
        },
      },
      {
        id: 'act_tasks',
        group: 'Actions',
        title: 'Go to To-Do List',
        subtitle: 'Shortcut 3',
        icon: CheckSquare,
        onSelect: () => {
          onNavigate('tasks');
          onClose();
        },
      },
      {
        id: 'act_calendar',
        group: 'Actions',
        title: 'Go to Calendar & Reminders',
        subtitle: 'Shortcut 4',
        icon: Calendar,
        onSelect: () => {
          onNavigate('calendar');
          onClose();
        },
      },
      {
        id: 'act_theme',
        group: 'Actions',
        title: theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
        subtitle: 'Shortcut D',
        icon: theme === 'dark' ? Sun : Moon,
        onSelect: () => {
          onToggleTheme();
          onClose();
        },
      },
    ];

    const filteredActions = q
      ? quickActions.filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            (a.subtitle && a.subtitle.toLowerCase().includes(q))
        )
      : quickActions;

    const matchedNotes: PaletteResult[] = notes
      .filter((n) => {
        if (!q) return n.pinned;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q)) ||
          n.links.some((l) => l.title.toLowerCase().includes(q))
        );
      })
      .slice(0, 6)
      .map((n) => ({
        id: n.id,
        group: 'Notes',
        title: n.title || 'Untitled Note',
        subtitle: n.tags.length > 0 ? n.tags.map((t) => `#${t}`).join(' · ') : 'Note',
        icon: FileText,
        onSelect: () => {
          onOpenNote(n.id);
          onClose();
        },
      }));

    const matchedTasks: PaletteResult[] = tasks
      .filter((t) => {
        if (!q) return false;
        return (
          t.title.toLowerCase().includes(q) ||
          t.notes.toLowerCase().includes(q)
        );
      })
      .slice(0, 5)
      .map((t) => ({
        id: t.id,
        group: 'Tasks',
        title: t.title,
        subtitle: `${t.completed ? 'Completed' : t.priority + ' priority'}${
          t.dueDate ? ` · ${formatShortDate(t.dueDate)}` : ''
        }`,
        icon: CheckSquare,
        onSelect: () => {
          onNavigate('tasks');
          onClose();
        },
      }));

    const matchedReminders: PaletteResult[] = reminders
      .filter((r) => {
        if (!q) return false;
        return (
          r.title.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q)
        );
      })
      .slice(0, 5)
      .map((r) => ({
        id: r.id,
        group: 'Reminders',
        title: r.title,
        subtitle: `${formatShortDate(r.date)} · ${formatTime12h(r.time)}`,
        icon: Bell,
        onSelect: () => {
          onJumpToDate(r.date);
          onClose();
        },
      }));

    return [...matchedNotes, ...matchedTasks, ...matchedReminders, ...filteredActions];
  }, [
    notes,
    onClose,
    onCreateNote,
    onJumpToDate,
    onNavigate,
    onOpenNote,
    onToggleTheme,
    query,
    reminders,
    tasks,
    theme,
  ]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (results.length === 0 ? 0 : (prev + 1) % results.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        results.length === 0 ? 0 : (prev - 1 + results.length) % results.length
      );
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      results[selectedIndex].onSelect();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-zinc-950/50 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quick search and commands"
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-zinc-200 dark:border-zinc-800">
          <Search className="w-4 h-4 text-zinc-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search notes, tasks, reminders, or run a command..."
            className="flex-1 bg-transparent text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none min-h-[32px]"
          />
          <button
            type="button"
            onClick={onClose}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto py-2">
          {results.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No matching notes, tasks, or commands for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            results.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={item.onSelect}
                  className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-zinc-100 dark:bg-zinc-900 text-zinc-950 dark:text-zinc-50'
                      : 'text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-zinc-400 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{item.title}</p>
                      {item.subtitle && (
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 shrink-0">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-[11px] text-zinc-400 dark:text-zinc-500 font-mono">
          <span>↑↓ Navigate · Enter Open</span>
          <span>Esc Close</span>
        </div>
      </div>
    </div>
  );
};
