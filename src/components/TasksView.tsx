import React, { useMemo, useRef, useState } from 'react';
import { Calendar, Check, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Task, TaskPriority } from '../types/notebook';
import {
  formatShortDate,
  isDateOverdue,
  toLocalDateKey,
} from '../utils/dateUtils';

interface TasksViewProps {
  tasks: Task[];
  onCreateTask: (input: {
    title: string;
    notes?: string;
    dueDate: string | null;
    priority: TaskPriority;
  }) => Promise<Task>;
  onUpdateTask: (task: Task) => Promise<Task>;
  onToggleTask: (taskId: string) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onClearCompleted: () => Promise<void>;
  composerRef?: React.RefObject<HTMLInputElement | null>;
}

const PRIORITY_META: Record<TaskPriority, { label: string; className: string; weight: number }> = {
  high: { label: 'High', className: 'text-red-600 dark:text-red-400 font-medium', weight: 0 },
  medium: { label: 'Medium', className: 'text-amber-600 dark:text-amber-400 font-medium', weight: 1 },
  low: { label: 'Low', className: 'text-zinc-500 dark:text-zinc-400', weight: 2 },
};

export const TasksView: React.FC<TasksViewProps> = ({
  tasks,
  onCreateTask,
  onUpdateTask,
  onToggleTask,
  onDeleteTask,
  onClearCompleted,
  composerRef,
}) => {
  const localRef = useRef<HTMLInputElement>(null);
  const inputRef = composerRef ?? localRef;

  const todayKey = toLocalDateKey();

  // New task form
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState<string>(todayKey);
  const [priority, setPriority] = useState<TaskPriority>('medium');

  // Filters & sorting
  const [statusFilter, setStatusFilter] = useState<'active' | 'completed' | 'all'>('active');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'dueDate' | 'priority' | 'newest'>('dueDate');

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editPriority, setEditPriority] = useState<TaskPriority>('medium');

  const activeCount = useMemo(() => tasks.filter((t) => !t.completed).length, [tasks]);
  const completedCount = useMemo(() => tasks.filter((t) => t.completed).length, [tasks]);

  const visibleTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (statusFilter === 'active' && t.completed) return false;
        if (statusFilter === 'completed' && !t.completed) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (q && !t.title.toLowerCase().includes(q) && !t.notes.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        if (sortBy === 'priority') {
          const diff = PRIORITY_META[a.priority].weight - PRIORITY_META[b.priority].weight;
          if (diff !== 0) return diff;
        } else if (sortBy === 'newest') {
          return b.createdAt.localeCompare(a.createdAt);
        }
        // Default: dueDate ascending
        if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
          return a.dueDate.localeCompare(b.dueDate);
        }
        if (a.dueDate && !b.dueDate) return -1;
        if (!a.dueDate && b.dueDate) return 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [tasks, statusFilter, priorityFilter, searchQuery, sortBy]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreateTask({
      title: title.trim(),
      dueDate: dueDate || null,
      priority,
    });
    setTitle('');
    setPriority('medium');
  };

  const startEdit = (task: Task) => {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditNotes(task.notes);
    setEditDueDate(task.dueDate ?? '');
    setEditPriority(task.priority);
  };

  const saveEdit = async (task: Task) => {
    if (!editTitle.trim()) return;
    await onUpdateTask({
      ...task,
      title: editTitle.trim(),
      notes: editNotes.trim(),
      dueDate: editDueDate || null,
      priority: editPriority,
    });
    setEditingId(null);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-10 py-6 sm:py-8 lg:py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-zinc-200 dark:border-zinc-800">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-950 dark:text-zinc-50">
            To-Do List
          </h1>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            {activeCount} active · {completedCount} completed
          </p>
        </div>

        {completedCount > 0 && (
          <button
            type="button"
            onClick={onClearCompleted}
            className="self-start sm:self-auto min-h-[38px] px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-900 transition-colors whitespace-nowrap cursor-pointer"
          >
            Clear completed ({completedCount})
          </button>
        )}
      </div>

      {/* Task Composer */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-3 sm:p-4 space-y-3"
      >
        <input
          ref={inputRef}
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What needs to be done?"
          className="w-full min-h-[42px] px-2 bg-transparent text-sm sm:text-base font-medium text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              <Calendar className="w-3.5 h-3.5" />
              <span className="sr-only">Due date</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="min-h-[36px] px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-mono text-zinc-800 dark:text-zinc-200 tabular-nums focus:outline-none focus:border-blue-600"
              />
            </label>

            <div
              className="flex items-center gap-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-950 p-0.5 border border-zinc-200/80 dark:border-zinc-800"
              role="group"
              aria-label="Task priority"
            >
              {(['low', 'medium', 'high'] as TaskPriority[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPriority(p)}
                  className={`min-h-[34px] px-3 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer ${
                    priority === p
                      ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-2xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={!title.trim()}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Task</span>
          </button>
        </div>
      </form>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <div className="inline-flex items-center gap-0.5 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900">
            {(['active', 'completed', 'all'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`min-h-[34px] px-3 rounded-md text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === status
                    ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-2xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {/* Priority Filter */}
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            aria-label="Filter by priority"
            className="min-h-[40px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs font-medium text-zinc-700 dark:text-zinc-300 focus:outline-none focus:border-blue-600 cursor-pointer"
          >
            <option value="all">All priorities</option>
            <option value="high">High priority</option>
            <option value="medium">Medium priority</option>
            <option value="low">Low priority</option>
          </select>

          {/* Sort Selector */}
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'dueDate' | 'priority' | 'newest')}
            aria-label="Sort tasks"
            className="min-h-[40px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs font-medium text-zinc-700 dark:text-zinc-300 focus:outline-none focus:border-blue-600 cursor-pointer"
          >
            <option value="dueDate">Sort: Due date</option>
            <option value="priority">Sort: Priority</option>
            <option value="newest">Sort: Newest</option>
          </select>
        </div>

        {/* Search */}
        <div className="relative md:w-56">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter tasks..."
            className="w-full min-h-[40px] pl-8 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      {/* Task List */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 divide-y divide-zinc-100 dark:divide-zinc-900">
        {visibleTasks.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              No tasks match this view
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Add a task above or switch filters to see your full list.
            </p>
          </div>
        ) : (
          visibleTasks.map((task) => {
            const isEditing = editingId === task.id;
            const overdue = !task.completed && isDateOverdue(task.dueDate);
            const pMeta = PRIORITY_META[task.priority];

            if (isEditing) {
              return (
                <div key={task.id} className="p-4 bg-zinc-50/80 dark:bg-zinc-900/50 space-y-3">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm font-medium text-zinc-950 dark:text-zinc-50 focus:outline-none focus:border-blue-600"
                  />
                  <textarea
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    rows={2}
                    placeholder="Optional notes..."
                    className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 focus:outline-none focus:border-blue-600"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="date"
                        value={editDueDate}
                        onChange={(e) => setEditDueDate(e.target.value)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs font-mono text-zinc-800 dark:text-zinc-200"
                      />
                      <select
                        value={editPriority}
                        onChange={(e) => setEditPriority(e.target.value as TaskPriority)}
                        className="min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-zinc-800 dark:text-zinc-200"
                      >
                        <option value="low">Low priority</option>
                        <option value="medium">Medium priority</option>
                        <option value="high">High priority</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="min-h-[38px] px-3 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => saveEdit(task)}
                        className="min-h-[38px] px-3.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 cursor-pointer"
                      >
                        Save Changes
                      </button>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={task.id}
                className="flex items-start gap-3 px-3 sm:px-4 py-3.5 hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 transition-colors group"
              >
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  aria-label={
                    task.completed
                      ? `Mark "${task.title}" as incomplete`
                      : `Mark "${task.title}" as completed`
                  }
                  className="min-h-[44px] min-w-[44px] -m-2 flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                      task.completed
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-zinc-300 dark:border-zinc-700 hover:border-blue-600 dark:hover:border-blue-400'
                    }`}
                  >
                    {task.completed && <Check className="w-3.5 h-3.5" />}
                  </span>
                </button>

                <div className="flex-1 min-w-0 pt-0.5">
                  <p
                    className={`text-sm font-medium leading-snug ${
                      task.completed
                        ? 'line-through text-zinc-400 dark:text-zinc-500'
                        : 'text-zinc-950 dark:text-zinc-50'
                    }`}
                  >
                    {task.title}
                  </p>
                  {task.notes && (
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
                      {task.notes}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    <span className={task.completed ? 'text-zinc-400' : pMeta.className}>
                      {pMeta.label} priority
                    </span>
                    {task.dueDate && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            overdue
                              ? 'text-red-600 dark:text-red-400 font-medium'
                              : task.dueDate === todayKey && !task.completed
                              ? 'text-blue-600 dark:text-blue-400 font-medium'
                              : ''
                          }
                        >
                          {overdue
                            ? `Overdue (${formatShortDate(task.dueDate)})`
                            : formatShortDate(task.dueDate)}
                        </span>
                      </>
                    )}
                    {task.completed && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-600 dark:text-emerald-400">Completed</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => startEdit(task)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                    aria-label={`Edit task ${task.title}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                    aria-label={`Delete task ${task.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
