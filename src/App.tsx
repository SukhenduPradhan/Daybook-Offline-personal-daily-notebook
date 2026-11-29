import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarView } from './components/CalendarView';
import { CommandPalette } from './components/CommandPalette';
import {
  DesktopSidebar,
  MobileBottomNav,
  MobileTopBar,
} from './components/Navigation';
import { NotesView } from './components/NotesView';
import { OfflineBanner } from './components/OfflineBanner';
import { ReminderAlerts } from './components/ReminderAlerts';
import { ShortcutsModal } from './components/ShortcutsModal';
import { TasksView } from './components/TasksView';
import { TodayDashboard } from './components/TodayDashboard';
import { useNotebookStore } from './hooks/useNotebookStore';
import { useTheme } from './hooks/useTheme';
import type { NavSection } from './types/notebook';
import { toLocalDateKey } from './utils/dateUtils';

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const store = useNotebookStore();

  const [activeSection, setActiveSection] = useState<NavSection>('today');
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() => toLocalDateKey());
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const todayQuickInputRef = useRef<HTMLInputElement>(null);
  const taskComposerRef = useRef<HTMLInputElement>(null);
  const reminderInputRef = useRef<HTMLInputElement>(null);

  const todayKey = toLocalDateKey();

  const counts = useMemo(() => {
    const activeTasks = store.tasks.filter((t) => !t.completed);
    const todayPending = activeTasks.filter(
      (t) => t.dueDate !== null && t.dueDate <= todayKey
    ).length;
    const upcomingReminders = store.reminders.filter(
      (r) => !r.dismissed && r.date >= todayKey
    ).length;

    return {
      todayPending,
      notesCount: store.notes.length,
      activeTasks: activeTasks.length,
      upcomingReminders,
    };
  }, [store.notes.length, store.reminders, store.tasks, todayKey]);

  const handleOpenNote = useCallback((noteId: string) => {
    setSelectedNoteId(noteId);
    setActiveSection('notes');
  }, []);

  const handleCreateNoteAndOpen = useCallback(async () => {
    const note = await store.createNote();
    setSelectedNoteId(note.id);
    setActiveSection('notes');
  }, [store]);

  const handleJumpToDate = useCallback((dateKey: string) => {
    setSelectedDate(dateKey);
    setActiveSection('calendar');
  }, []);

  // Desktop keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + K always opens command palette
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShortcutsOpen(false);
        setCommandOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        if (commandOpen) {
          setCommandOpen(false);
          return;
        }
        if (shortcutsOpen) {
          setShortcutsOpen(false);
          return;
        }
      }

      if (commandOpen || shortcutsOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;

      const key = e.key.toLowerCase();
      if (key === '1') {
        e.preventDefault();
        setActiveSection('today');
      } else if (key === '2') {
        e.preventDefault();
        setActiveSection('notes');
      } else if (key === '3') {
        e.preventDefault();
        setActiveSection('tasks');
      } else if (key === '4') {
        e.preventDefault();
        setActiveSection('calendar');
      } else if (key === 'd') {
        e.preventDefault();
        toggleTheme();
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (key === 'n') {
        e.preventDefault();
        if (activeSection === 'notes') {
          handleCreateNoteAndOpen();
        } else if (activeSection === 'tasks') {
          taskComposerRef.current?.focus();
        } else if (activeSection === 'calendar') {
          reminderInputRef.current?.focus();
        } else {
          todayQuickInputRef.current?.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeSection,
    commandOpen,
    handleCreateNoteAndOpen,
    shortcutsOpen,
    toggleTheme,
  ]);

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50">
      <DesktopSidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenCommandPalette={() => setCommandOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        counts={counts}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <MobileTopBar
          activeSection={activeSection}
          theme={theme}
          onToggleTheme={toggleTheme}
          onOpenCommandPalette={() => setCommandOpen(true)}
        />

        <main
          className={`flex-1 min-w-0 ${
            activeSection === 'notes' ? 'pb-16 md:pb-0' : 'pb-24 md:pb-8'
          }`}
        >
          {store.loading ? (
            <div className="max-w-5xl mx-auto px-6 py-12 space-y-6 animate-pulse">
              <div className="h-8 w-64 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
              <div className="h-4 w-96 max-w-full rounded bg-zinc-100 dark:bg-zinc-900" />
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-4">
                <div className="lg:col-span-7 h-64 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
                <div className="lg:col-span-5 h-64 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
              </div>
            </div>
          ) : store.error ? (
            <div className="max-w-md mx-auto px-6 py-16 text-center">
              <h1 className="text-lg font-semibold font-display text-zinc-950 dark:text-zinc-50">
                Local Storage Unavailable
              </h1>
              <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
                {store.error}
              </p>
            </div>
          ) : (
            <>
              {activeSection === 'today' && (
                <TodayDashboard
                  notes={store.notes}
                  tasks={store.tasks}
                  reminders={store.reminders}
                  onToggleTask={store.toggleTaskComplete}
                  onCreateTask={store.createTask}
                  onOpenNote={handleOpenNote}
                  onCreateNote={handleCreateNoteAndOpen}
                  onNavigate={setActiveSection}
                  onJumpToDate={handleJumpToDate}
                  quickInputRef={todayQuickInputRef}
                />
              )}

              {activeSection === 'notes' && (
                <NotesView
                  notes={store.notes}
                  selectedNoteId={selectedNoteId}
                  onSelectNote={setSelectedNoteId}
                  onCreateNote={() => store.createNote()}
                  onUpdateNote={store.updateNote}
                  onDeleteNote={store.deleteNote}
                  onTogglePin={store.togglePinNote}
                  onAddLink={store.addLinkToNote}
                  onRemoveLink={store.removeLinkFromNote}
                  onAttachImages={store.attachImagesToNote}
                  onRemoveImage={store.removeImageFromNote}
                  loadImagesForNote={store.loadImagesForNote}
                />
              )}

              {activeSection === 'tasks' && (
                <TasksView
                  tasks={store.tasks}
                  onCreateTask={store.createTask}
                  onUpdateTask={store.updateTask}
                  onToggleTask={store.toggleTaskComplete}
                  onDeleteTask={store.deleteTask}
                  onClearCompleted={store.clearCompletedTasks}
                  composerRef={taskComposerRef}
                />
              )}

              {activeSection === 'calendar' && (
                <CalendarView
                  tasks={store.tasks}
                  reminders={store.reminders}
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  notificationState={store.notificationState}
                  onRequestNotificationPermission={store.requestNotificationPermission}
                  onCreateReminder={store.createReminder}
                  onDeleteReminder={store.deleteReminder}
                  onTriggerTestAlert={store.triggerTestAlert}
                  onToggleTask={store.toggleTaskComplete}
                  onCreateTask={store.createTask}
                  reminderInputRef={reminderInputRef}
                />
              )}
            </>
          )}
        </main>
      </div>

      <MobileBottomNav
        activeSection={activeSection}
        onSelectSection={setActiveSection}
      />

      <ReminderAlerts
        alerts={store.activeAlerts}
        onDismiss={store.dismissAlert}
        onSnooze={store.snoozeAlert}
      />

      <OfflineBanner />

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        notes={store.notes}
        tasks={store.tasks}
        reminders={store.reminders}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={setActiveSection}
        onOpenNote={handleOpenNote}
        onCreateNote={handleCreateNoteAndOpen}
        onJumpToDate={handleJumpToDate}
      />

      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
}
