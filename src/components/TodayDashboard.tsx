import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Calendar,
  Check,
  FileText,
  Image as ImageIcon,
  Link2,
  Pin,
  Plus,
} from 'lucide-react';
import type { NavSection, Note, Reminder, Task, TaskPriority } from '../types/notebook';
import {
  formatLongDate,
  formatRelativeTimestamp,
  formatShortDate,
  formatTime12h,
  isDateOverdue,
  toLocalDateKey,
} from '../utils/dateUtils';

interface TodayDashboardProps {
  notes: Note[];
  tasks: Task[];
  reminders: Reminder[];
  onToggleTask: (taskId: string) => void;
  onCreateTask: (input: {
    title: string;
    dueDate: string | null;
    priority: TaskPriority;
  }) => Promise<Task>;
  onOpenNote: (noteId: string) => void;
  onCreateNote: () => void;
  onNavigate: (section: NavSection) => void;
  onJumpToDate: (dateKey: string) => void;
  quickInputRef?: React.RefObject<HTMLInputElement | null>;
}

const PRIORITY_TEXT: Record<TaskPriority, { label: string; className: string }> = {
  high: { label: 'High priority', className: 'text-red-600 dark:text-red-400 font-medium' },
  medium: { label: 'Medium', className: 'text-amber-600 dark:text-amber-400 font-medium' },
  low: { label: 'Low', className: 'text-zinc-500 dark:text-zinc-400' },
};

export const TodayDashboard: React.FC<TodayDashboardProps> = ({
  notes,
  tasks,
  reminders,
  onToggleTask,
  onCreateTask,
  onOpenNote,
  onCreateNote,
  onNavigate,
  onJumpToDate,
  quickInputRef,
}) => {
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('medium');
  const localInputRef = useRef<HTMLInputElement>(null);
  const inputRef = quickInputRef ?? localInputRef;

  const todayKey = toLocalDateKey();

  const activeTasks = useMemo(() => {
    return tasks
      .filter((t) => !t.completed)
      .sort((a, b) => {
        const aOverdue = isDateOverdue(a.dueDate);
        const bOverdue = isDateOverdue(b.dueDate);
        if (aOverdue !== bOverdue) return aOverdue ? -1 : 1;
        if (a.dueDate === todayKey && b.dueDate !== todayKey) return -1;
        if (b.dueDate === todayKey && a.dueDate !== todayKey) return 1;
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }
        const weight = { high: 0, medium: 1, low: 2 };
        return weight[a.priority] - weight[b.priority];
      });
  }, [tasks, todayKey]);

  const dueTodayOrOverdueCount = useMemo(
    () => activeTasks.filter((t) => t.dueDate && t.dueDate <= todayKey).length,
    [activeTasks, todayKey]
  );

  const upcomingReminders = useMemo(() => {
    return reminders
      .filter((r) => !r.dismissed && r.date >= todayKey)
      .slice(0, 6);
  }, [reminders, todayKey]);

  const pinnedNotes = useMemo(() => {
    return notes.filter((n) => n.pinned);
  }, [notes]);

  const handleQuickAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    await onCreateTask({
      title: quickTitle.trim(),
      dueDate: todayKey,
      priority: quickPriority,
    });
    setQuickTitle('');
    setQuickPriority('medium');
  };

  const completedTodayCount = useMemo(
    () => tasks.filter((t) => t.completed && t.dueDate === todayKey).length,
    [tasks, todayKey]
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 lg:py-10 space-y-8">
      {/* Masthead */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
            Daily Reference · {todayKey}
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-950 dark:text-zinc-50">
            {formatLongDate()}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            <span>{activeTasks.length} active tasks</span>
            <span aria-hidden="true">·</span>
            <span>{dueTodayOrOverdueCount} due today</span>
            <span aria-hidden="true">·</span>
            <span>{upcomingReminders.length} upcoming reminders</span>
            <span aria-hidden="true">·</span>
            <span>{pinnedNotes.length} pinned notes</span>
            {completedTodayCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  {completedTodayCount} completed today
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onCreateNote}
            className="min-h-[42px] px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-sm font-medium hover:bg-zinc-800 dark:hover:bg-white inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Note</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 text-sm font-medium hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Calendar className="w-4 h-4" />
            <span>Schedule</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Today Grid: Active Tasks + Upcoming Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Active Tasks Column */}
        <section aria-labelledby="today-tasks-heading" className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2
              id="today-tasks-heading"
              className="text-base font-semibold font-display text-zinc-950 dark:text-zinc-50"
            >
              Active Tasks
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tasks')}
              className="min-h-[36px] px-2 -mr-2 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>All tasks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Quick Inline Task Composer */}
          <form
            onSubmit={handleQuickAddTask}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Add a task for today..."
              className="flex-1 min-h-[40px] px-2.5 bg-transparent text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none"
            />
            <div className="flex items-center justify-between sm:justify-end gap-2 px-1 sm:px-0">
              <div className="flex items-center gap-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-950 p-0.5 border border-zinc-200/70 dark:border-zinc-800">
                {(['low', 'medium', 'high'] as TaskPriority[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setQuickPriority(p)}
                    className={`min-h-[34px] px-2.5 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer ${
                      quickPriority === p
                        ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-2xs'
                        : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <button
                type="submit"
                disabled={!quickTitle.trim()}
                className="min-h-[40px] px-3.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Add
              </button>
            </div>
          </form>

          {/* Task Rows */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-y divide-zinc-100 dark:divide-zinc-900">
            {activeTasks.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  You&apos;re all caught up
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Add a task above to plan your day, or review completed items in Tasks.
                </p>
              </div>
            ) : (
              activeTasks.slice(0, 7).map((task) => {
                const overdue = isDateOverdue(task.dueDate);
                const priorityMeta = PRIORITY_TEXT[task.priority];
                return (
                  <div
                    key={task.id}
                    className="flex items-start gap-3 px-3 sm:px-4 py-3 hover:bg-zinc-50/80 dark:hover:bg-zinc-900/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleTask(task.id)}
                      aria-label={`Mark "${task.title}" as completed`}
                      className="min-h-[44px] min-w-[44px] -m-2 flex items-center justify-center shrink-0 cursor-pointer group"
                    >
                      <span className="w-5 h-5 rounded-md border border-zinc-300 dark:border-zinc-700 group-hover:border-blue-600 dark:group-hover:border-blue-400 flex items-center justify-center transition-colors">
                        <Check className="w-3.5 h-3.5 text-transparent group-hover:text-blue-600/40 transition-colors" />
                      </span>
                    </button>
                    <div className="flex-1 min-w-0 pt-0.5">
                      <p className="text-sm font-medium text-zinc-950 dark:text-zinc-50 leading-snug">
                        {task.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                        <span className={priorityMeta.className}>{priorityMeta.label}</span>
                        {task.dueDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span
                              className={
                                overdue
                                  ? 'text-red-600 dark:text-red-400 font-medium'
                                  : task.dueDate === todayKey
                                  ? 'text-blue-600 dark:text-blue-400 font-medium'
                                  : ''
                              }
                            >
                              {overdue ? `Overdue (${formatShortDate(task.dueDate)})` : formatShortDate(task.dueDate)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Upcoming Reminders Column */}
        <section aria-labelledby="today-reminders-heading" className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2
              id="today-reminders-heading"
              className="text-base font-semibold font-display text-zinc-950 dark:text-zinc-50"
            >
              Upcoming Reminders
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="min-h-[36px] px-2 -mr-2 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Calendar</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-y divide-zinc-100 dark:divide-zinc-900">
            {upcomingReminders.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  No upcoming reminders
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Schedule time-based alerts from the Calendar view.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className="mt-4 min-h-[40px] px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
                >
                  Add Reminder
                </button>
              </div>
            ) : (
              upcomingReminders.map((rem) => {
                const isToday = rem.date === todayKey;
                return (
                  <button
                    key={rem.id}
                    type="button"
                    onClick={() => onJumpToDate(rem.date)}
                    className="w-full text-left px-4 py-3.5 flex items-start justify-between gap-3 hover:bg-zinc-50/80 dark:hover:bg-zinc-900/40 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <Bell
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          isToday
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-zinc-400 dark:text-zinc-500'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-zinc-950 dark:text-zinc-50 leading-snug">
                          {rem.title}
                        </p>
                        {rem.description && (
                          <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-1">
                            {rem.description}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono text-xs tabular-nums">
                      <p
                        className={
                          isToday
                            ? 'text-blue-600 dark:text-blue-400 font-medium'
                            : 'text-zinc-600 dark:text-zinc-300'
                        }
                      >
                        {formatShortDate(rem.date)}
                      </p>
                      <p className="text-zinc-400 dark:text-zinc-500 mt-0.5">
                        {formatTime12h(rem.time)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Pinned Notes Quick-Access Section */}
      <section aria-labelledby="pinned-notes-heading" className="space-y-4 pt-2">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="pinned-notes-heading"
            className="text-base font-semibold font-display text-zinc-950 dark:text-zinc-50"
          >
            Pinned Notes
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('notes')}
            className="min-h-[36px] px-2 -mr-2 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-100 inline-flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span>Browse all notes</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {pinnedNotes.length === 0 ? (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-6 py-10 text-center">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              No pinned notes yet
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Pin reference notes in the Notes section to keep them one tap away on your Today dashboard.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pinnedNotes.map((note) => (
              <button
                key={note.id}
                type="button"
                onClick={() => onOpenNote(note.id)}
                className="text-left rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors flex flex-col justify-between gap-4 cursor-pointer group"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold font-display text-zinc-950 dark:text-zinc-50 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-1">
                      {note.title || 'Untitled Note'}
                    </h3>
                    <Pin className="w-3.5 h-3.5 text-zinc-400 shrink-0 mt-0.5" />
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-3 whitespace-pre-line">
                    {note.content || 'Empty note — click to start writing.'}
                  </p>
                </div>

                <div className="pt-3 border-t border-zinc-100 dark:border-zinc-900 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                  <span className="truncate">
                    {note.tags.length > 0
                      ? note.tags.map((t) => `#${t}`).join(' · ')
                      : formatRelativeTimestamp(note.updatedAt)}
                  </span>
                  <span className="flex items-center gap-2.5 shrink-0 text-zinc-400 dark:text-zinc-500">
                    {note.links.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Link2 className="w-3 h-3" />
                        {note.links.length}
                      </span>
                    )}
                    {note.imageIds.length > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <ImageIcon className="w-3 h-3" />
                        {note.imageIds.length}
                      </span>
                    )}
                    {note.links.length === 0 && note.imageIds.length === 0 && (
                      <FileText className="w-3 h-3" />
                    )}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
