import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Reminder, Task, TaskPriority } from '../types/notebook';
import type { NotificationState } from '../hooks/useNotebookStore';
import {
  formatShortDate,
  formatTime12h,
  getDefaultReminderTime,
  parseDateKey,
  toLocalDateKey,
} from '../utils/dateUtils';

interface CalendarViewProps {
  tasks: Task[];
  reminders: Reminder[];
  selectedDate: string;
  onSelectDate: (dateKey: string) => void;
  notificationState: NotificationState;
  onRequestNotificationPermission: () => Promise<NotificationPermission | 'unsupported'>;
  onCreateReminder: (input: {
    title: string;
    description?: string;
    date: string;
    time: string;
  }) => Promise<Reminder>;
  onDeleteReminder: (id: string) => Promise<void>;
  onTriggerTestAlert: (reminder: Reminder) => Promise<void>;
  onToggleTask: (taskId: string) => Promise<void>;
  onCreateTask: (input: {
    title: string;
    dueDate: string | null;
    priority: TaskPriority;
  }) => Promise<Task>;
  reminderInputRef?: React.RefObject<HTMLInputElement | null>;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  tasks,
  reminders,
  selectedDate,
  onSelectDate,
  notificationState,
  onRequestNotificationPermission,
  onCreateReminder,
  onDeleteReminder,
  onTriggerTestAlert,
  onToggleTask,
  onCreateTask,
  reminderInputRef,
}) => {
  const todayKey = toLocalDateKey();
  const initialDate = parseDateKey(selectedDate);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  useEffect(() => {
    const parsed = parseDateKey(selectedDate);
    setViewYear(parsed.getFullYear());
    setViewMonth(parsed.getMonth());
  }, [selectedDate]);

  // Reminder form state
  const localRemRef = useRef<HTMLInputElement>(null);
  const remInputRef = reminderInputRef ?? localRemRef;
  const [remTitle, setRemTitle] = useState('');
  const [remTime, setRemTime] = useState(getDefaultReminderTime);
  const [remDesc, setRemDesc] = useState('');

  // Quick task for selected date
  const [dayTaskTitle, setDayTaskTitle] = useState('');

  // Map dateKey -> counts for fast monthly calendar cell rendering
  const dayStats = useMemo(() => {
    const map = new Map<string, { tasks: number; activeTasks: number; reminders: number }>();

    for (const t of tasks) {
      if (!t.dueDate) continue;
      const cur = map.get(t.dueDate) ?? { tasks: 0, activeTasks: 0, reminders: 0 };
      cur.tasks += 1;
      if (!t.completed) cur.activeTasks += 1;
      map.set(t.dueDate, cur);
    }

    for (const r of reminders) {
      if (r.dismissed) continue;
      const cur = map.get(r.date) ?? { tasks: 0, activeTasks: 0, reminders: 0 };
      cur.reminders += 1;
      map.set(r.date, cur);
    }

    return map;
  }, [tasks, reminders]);

  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = firstOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{ dateKey: string; dayNumber: number; inCurrentMonth: boolean }> = [];

    // Leading days from previous month
    for (let i = startOffset - 1; i >= 0; i--) {
      const dayNum = daysInPrevMonth - i;
      const dt = new Date(viewYear, viewMonth - 1, dayNum);
      cells.push({
        dateKey: toLocalDateKey(dt),
        dayNumber: dayNum,
        inCurrentMonth: false,
      });
    }

    // Days in current month
    for (let d = 1; d <= daysInMonth; d++) {
      const dt = new Date(viewYear, viewMonth, d);
      cells.push({
        dateKey: toLocalDateKey(dt),
        dayNumber: d,
        inCurrentMonth: true,
      });
    }

    // Trailing days to complete 42-cell (6-row) grid cleanly
    let nextDay = 1;
    while (cells.length < 42) {
      const dt = new Date(viewYear, viewMonth + 1, nextDay);
      cells.push({
        dateKey: toLocalDateKey(dt),
        dayNumber: nextDay,
        inCurrentMonth: false,
      });
      nextDay += 1;
    }

    return cells;
  }, [viewYear, viewMonth]);

  const monthHeading = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
      month: 'long',
      year: 'numeric',
    });
  }, [viewYear, viewMonth]);

  const selectedDayTasks = useMemo(
    () => tasks.filter((t) => t.dueDate === selectedDate),
    [tasks, selectedDate]
  );

  const selectedDayReminders = useMemo(
    () => reminders.filter((r) => r.date === selectedDate),
    [reminders, selectedDate]
  );

  const selectedDateFormatted = useMemo(() => {
    return parseDateKey(selectedDate).toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });
  }, [selectedDate]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const jumpToToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onSelectDate(todayKey);
  };

  const handleAddReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!remTitle.trim()) return;
    await onCreateReminder({
      title: remTitle.trim(),
      description: remDesc.trim(),
      date: selectedDate,
      time: remTime || '09:00',
    });
    setRemTitle('');
    setRemDesc('');
  };

  const handleAddDayTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dayTaskTitle.trim()) return;
    await onCreateTask({
      title: dayTaskTitle.trim(),
      dueDate: selectedDate,
      priority: 'medium',
    });
    setDayTaskTitle('');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 lg:py-10 space-y-6">
      {/* Header & Notification Control */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-950 dark:text-zinc-50">
            Calendar & Reminders
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Highlighted dates show scheduled tasks and reminders. Due reminders trigger in-app and browser alerts.
          </p>
        </div>

        {/* Browser Notifications Control */}
        <div className="shrink-0">
          {notificationState.supported && notificationState.permission === 'default' && (
            <button
              type="button"
              onClick={onRequestNotificationPermission}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
            >
              <BellRing className="w-4 h-4" />
              <span>Enable Browser Alerts</span>
            </button>
          )}
          {notificationState.permission === 'granted' && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
              <Bell className="w-4 h-4" />
              <span>Browser & in-app alerts active</span>
            </span>
          )}
          {notificationState.permission === 'denied' && (
            <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              <BellOff className="w-4 h-4" />
              <span>Browser alerts blocked · Using in-app alerts</span>
            </span>
          )}
          {!notificationState.supported && (
            <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
              <Bell className="w-4 h-4" />
              <span>In-app reminder alerts active</span>
            </span>
          )}
        </div>
      </div>

      {/* Main Two-Column Calendar + Day Agenda */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Monthly Calendar Grid */}
        <section aria-label="Monthly calendar" className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-semibold font-display text-zinc-950 dark:text-zinc-50 tabular-nums">
              {monthHeading}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={jumpToToday}
                className="min-h-[38px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
              >
                Today
              </button>
              <button
                type="button"
                onClick={goPrevMonth}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
            {/* Weekday Headers */}
            <div className="grid grid-cols-7 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-2.5 text-center text-xs font-medium text-zinc-500 dark:text-zinc-400"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Day Grid */}
            <div className="grid grid-cols-7">
              {calendarDays.map((cell) => {
                const stats = dayStats.get(cell.dateKey);
                const hasTasks = (stats?.activeTasks ?? 0) > 0;
                const hasReminders = (stats?.reminders ?? 0) > 0;
                const isSelected = cell.dateKey === selectedDate;
                const isToday = cell.dateKey === todayKey;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    onClick={() => {
                      onSelectDate(cell.dateKey);
                      const parsed = parseDateKey(cell.dateKey);
                      if (parsed.getMonth() !== viewMonth || parsed.getFullYear() !== viewYear) {
                        setViewYear(parsed.getFullYear());
                        setViewMonth(parsed.getMonth());
                      }
                    }}
                    aria-label={`${cell.dateKey}${hasTasks ? `, ${stats?.activeTasks} tasks` : ''}${
                      hasReminders ? `, ${stats?.reminders} reminders` : ''
                    }`}
                    aria-pressed={isSelected}
                    className={`min-h-[58px] sm:min-h-[72px] p-1.5 sm:p-2 border-b border-r border-zinc-100 dark:border-zinc-900 flex flex-col items-start justify-between text-left transition-colors cursor-pointer relative ${
                      isSelected
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : cell.inCurrentMonth
                        ? 'hover:bg-zinc-50 dark:hover:bg-zinc-900/60 text-zinc-900 dark:text-zinc-100'
                        : 'bg-zinc-50/40 dark:bg-zinc-950 text-zinc-400 dark:text-zinc-600 hover:bg-zinc-100/60 dark:hover:bg-zinc-900/40'
                    }`}
                  >
                    <span
                      className={`text-xs font-mono tabular-nums leading-none px-1.5 py-1 rounded-md ${
                        isToday && !isSelected
                          ? 'bg-blue-600 text-white font-semibold'
                          : isToday && isSelected
                          ? 'font-bold underline underline-offset-2'
                          : ''
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {(hasTasks || hasReminders) && (
                      <div className="w-full flex flex-wrap items-center gap-1 mt-1">
                        {hasTasks && (
                          <span
                            className={`text-[10px] font-mono tabular-nums leading-none ${
                              isSelected
                                ? 'text-zinc-300 dark:text-zinc-700'
                                : 'text-blue-600 dark:text-blue-400 font-medium'
                            }`}
                          >
                            {stats?.activeTasks}T
                          </span>
                        )}
                        {hasReminders && (
                          <span
                            className={`text-[10px] font-mono tabular-nums leading-none ${
                              isSelected
                                ? 'text-amber-300 dark:text-amber-700'
                                : 'text-amber-600 dark:text-amber-400 font-medium'
                            }`}
                          >
                            {stats?.reminders}R
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400 font-mono">
            <span>
              <strong className="text-blue-600 dark:text-blue-400">T</strong> = Active tasks
            </span>
            <span>
              <strong className="text-amber-600 dark:text-amber-400">R</strong> = Reminders
            </span>
          </div>
        </section>

        {/* Selected Date Agenda & Reminder Form */}
        <section aria-labelledby="selected-day-heading" className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
              {formatShortDate(selectedDate)} · {selectedDate}
            </p>
            <h2
              id="selected-day-heading"
              className="mt-0.5 text-lg font-bold font-display text-zinc-950 dark:text-zinc-50"
            >
              {selectedDateFormatted}
            </h2>
          </div>

          {/* Add Reminder Form */}
          <form
            onSubmit={handleAddReminder}
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-4 space-y-3"
          >
            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Schedule Reminder for {formatShortDate(selectedDate)}
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                ref={remInputRef}
                type="text"
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
                placeholder="Reminder title..."
                className="flex-1 min-h-[40px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none focus:border-blue-600"
              />
              <input
                type="time"
                value={remTime}
                onChange={(e) => setRemTime(e.target.value)}
                aria-label="Reminder time"
                className="min-h-[40px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm font-mono text-zinc-950 dark:text-zinc-50 tabular-nums focus:outline-none focus:border-blue-600"
              />
            </div>
            <input
              type="text"
              value={remDesc}
              onChange={(e) => setRemDesc(e.target.value)}
              placeholder="Optional details..."
              className="w-full min-h-[38px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 focus:outline-none focus:border-blue-600"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!remTitle.trim()}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Reminder</span>
              </button>
            </div>
          </form>

          {/* Reminders on Selected Date */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
              Reminders ({selectedDayReminders.length})
            </h3>
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-y divide-zinc-100 dark:divide-zinc-900">
              {selectedDayReminders.length === 0 ? (
                <p className="px-4 py-6 text-xs text-zinc-500 dark:text-zinc-400 text-center">
                  No reminders scheduled for this day.
                </p>
              ) : (
                selectedDayReminders.map((rem) => (
                  <div
                    key={rem.id}
                    className="px-4 py-3 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          rem.dismissed
                            ? 'line-through text-zinc-400 dark:text-zinc-500'
                            : 'text-zinc-950 dark:text-zinc-50'
                        }`}
                      >
                        {rem.title}
                      </p>
                      {rem.description && (
                        <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                          {rem.description}
                        </p>
                      )}
                      <p className="mt-1 text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {formatTime12h(rem.time)}
                        {rem.dismissed ? ' · Dismissed' : rem.notified ? ' · Alerted' : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onTriggerTestAlert(rem)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                        title="Preview alert now"
                        aria-label={`Preview alert for ${rem.title}`}
                      >
                        <BellRing className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteReminder(rem.id)}
                        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                        aria-label={`Delete reminder ${rem.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Tasks Due on Selected Date */}
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
              Tasks Due ({selectedDayTasks.length})
            </h3>
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-y divide-zinc-100 dark:divide-zinc-900">
              {selectedDayTasks.map((task) => (
                <div key={task.id} className="px-3.5 py-3 flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleTask(task.id)}
                    aria-label={`Toggle task ${task.title}`}
                    className="min-h-[40px] min-w-[40px] -m-2 flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <span
                      className={`w-4.5 h-4.5 rounded border flex items-center justify-center ${
                        task.completed
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-zinc-300 dark:border-zinc-700'
                      }`}
                    >
                      {task.completed && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm truncate ${
                        task.completed
                          ? 'line-through text-zinc-400'
                          : 'text-zinc-900 dark:text-zinc-100 font-medium'
                      }`}
                    >
                      {task.title}
                    </p>
                  </div>
                  <span className="text-[11px] capitalize text-zinc-400 shrink-0">
                    {task.priority}
                  </span>
                </div>
              ))}

              <form onSubmit={handleAddDayTask} className="flex items-center gap-2 p-2">
                <input
                  type="text"
                  value={dayTaskTitle}
                  onChange={(e) => setDayTaskTitle(e.target.value)}
                  placeholder={`Add task due ${formatShortDate(selectedDate)}...`}
                  className="flex-1 min-h-[38px] px-2.5 bg-transparent text-xs text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!dayTaskTitle.trim()}
                  className="min-h-[36px] px-3 rounded-lg text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 disabled:opacity-40 cursor-pointer"
                >
                  Add
                </button>
              </form>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
