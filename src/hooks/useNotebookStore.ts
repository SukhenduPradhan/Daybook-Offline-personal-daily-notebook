import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getNotebookRepository } from '../services/dataService';
import type { Note, NoteLink, Reminder, StoredImage, Task, TaskPriority } from '../types/notebook';
import {
  generateId,
  getReminderDateTime,
  toLocalDateKey,
} from '../utils/dateUtils';

export interface NotificationState {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
}

export function useNotebookStore() {
  const repo = useMemo(() => getNotebookRepository(), []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [notes, setNotes] = useState<Note[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [activeAlerts, setActiveAlerts] = useState<Reminder[]>([]);

  const [notificationState, setNotificationState] = useState<NotificationState>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return { supported: false, permission: 'unsupported' };
    }
    return { supported: true, permission: Notification.permission };
  });

  const remindersRef = useRef<Reminder[]>(reminders);
  remindersRef.current = reminders;

  const sortNotes = useCallback((list: Note[]) => {
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, []);

  const sortTasks = useCallback((list: Task[]) => {
    return [...list].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, []);

  const sortReminders = useCallback((list: Reminder[]) => {
    return [...list].sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return a.time.localeCompare(b.time);
    });
  }, []);

  // Load initial data from IndexedDB
  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        await repo.init();
        const [loadedNotes, loadedTasks, loadedReminders] = await Promise.all([
          repo.getNotes(),
          repo.getTasks(),
          repo.getReminders(),
        ]);

        if (!cancelled) {
          setNotes(sortNotes(loadedNotes));
          setTasks(sortTasks(loadedTasks));
          setReminders(sortReminders(loadedReminders));
          setError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to open local notebook storage.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [repo, sortNotes, sortTasks, sortReminders]);

  // Browser notification permission request
  const requestNotificationPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotificationState({ supported: false, permission: 'unsupported' });
      return 'unsupported' as const;
    }
    const result = await Notification.requestPermission();
    setNotificationState({ supported: true, permission: result });
    return result;
  }, []);

  // Due reminder checker (runs every 15 seconds)
  useEffect(() => {
    if (loading) return;

    const checkDueReminders = async () => {
      const now = new Date();
      const dueList = remindersRef.current.filter((r) => {
        if (r.dismissed || r.notified) return false;
        const dt = getReminderDateTime(r.date, r.time);
        return dt.getTime() <= now.getTime();
      });

      if (dueList.length === 0) return;

      const updatedReminders: Reminder[] = [];
      for (const rem of dueList) {
        const updated: Reminder = {
          ...rem,
          notified: true,
          updatedAt: new Date().toISOString(),
        };
        await repo.saveReminder(updated);
        updatedReminders.push(updated);

        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(rem.title, {
              body: rem.description || `Scheduled for ${rem.time}`,
              icon: '/pwa-192x192.png',
              tag: rem.id,
            });
          } catch {
            // Fallback to in-app alert if browser blocks Notification constructor
          }
        }
      }

      setReminders((prev) =>
        sortReminders(
          prev.map((item) => updatedReminders.find((u) => u.id === item.id) ?? item)
        )
      );

      setActiveAlerts((prev) => {
        const existingIds = new Set(prev.map((a) => a.id));
        const additions = updatedReminders.filter((u) => !existingIds.has(u.id));
        return [...additions, ...prev];
      });
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 15000);
    return () => window.clearInterval(timer);
  }, [loading, repo, sortReminders]);

  // --- Note Operations ---
  const createNote = useCallback(
    async (partial?: Partial<Pick<Note, 'title' | 'content' | 'tags' | 'pinned'>>): Promise<Note> => {
      const nowIso = new Date().toISOString();
      const note: Note = {
        id: generateId('note'),
        title: partial?.title ?? '',
        content: partial?.content ?? '',
        tags: partial?.tags ?? [],
        links: [],
        imageIds: [],
        pinned: partial?.pinned ?? false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await repo.saveNote(note);
      setNotes((prev) => sortNotes([note, ...prev]));
      return note;
    },
    [repo, sortNotes]
  );

  const updateNote = useCallback(
    async (updatedNote: Note): Promise<Note> => {
      const saved: Note = {
        ...updatedNote,
        updatedAt: new Date().toISOString(),
      };
      await repo.saveNote(saved);
      setNotes((prev) => sortNotes(prev.map((n) => (n.id === saved.id ? saved : n))));
      return saved;
    },
    [repo, sortNotes]
  );

  const togglePinNote = useCallback(
    async (noteId: string) => {
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;
      await updateNote({ ...target, pinned: !target.pinned });
    },
    [notes, updateNote]
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      await repo.deleteNote(noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
    },
    [repo]
  );

  const addLinkToNote = useCallback(
    async (noteId: string, link: Omit<NoteLink, 'id'>) => {
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;
      const newLink: NoteLink = { id: generateId('lnk'), ...link };
      await updateNote({ ...target, links: [...target.links, newLink] });
    },
    [notes, updateNote]
  );

  const removeLinkFromNote = useCallback(
    async (noteId: string, linkId: string) => {
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;
      await updateNote({
        ...target,
        links: target.links.filter((l) => l.id !== linkId),
      });
    },
    [notes, updateNote]
  );

  const attachImagesToNote = useCallback(
    async (noteId: string, files: File[]): Promise<StoredImage[]> => {
      const target = notes.find((n) => n.id === noteId);
      if (!target || files.length === 0) return [];

      const created: StoredImage[] = [];
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        const stored: StoredImage = {
          id: generateId('img'),
          noteId,
          name: file.name || 'image.png',
          mimeType: file.type,
          blob: file,
          size: file.size,
          createdAt: new Date().toISOString(),
        };
        await repo.saveImage(stored);
        created.push(stored);
      }

      if (created.length > 0) {
        await updateNote({
          ...target,
          imageIds: [...target.imageIds, ...created.map((c) => c.id)],
        });
      }

      return created;
    },
    [notes, repo, updateNote]
  );

  const removeImageFromNote = useCallback(
    async (noteId: string, imageId: string) => {
      await repo.deleteImage(imageId);
      const target = notes.find((n) => n.id === noteId);
      if (!target) return;
      await updateNote({
        ...target,
        imageIds: target.imageIds.filter((id) => id !== imageId),
      });
    },
    [notes, repo, updateNote]
  );

  const loadImagesForNote = useCallback(
    async (noteId: string): Promise<StoredImage[]> => {
      return repo.getImagesForNote(noteId);
    },
    [repo]
  );

  // --- Task Operations ---
  const createTask = useCallback(
    async (input: {
      title: string;
      notes?: string;
      dueDate: string | null;
      priority: TaskPriority;
    }): Promise<Task> => {
      const nowIso = new Date().toISOString();
      const task: Task = {
        id: generateId('task'),
        title: input.title.trim(),
        notes: input.notes?.trim() ?? '',
        dueDate: input.dueDate,
        priority: input.priority,
        completed: false,
        completedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await repo.saveTask(task);
      setTasks((prev) => sortTasks([task, ...prev]));
      return task;
    },
    [repo, sortTasks]
  );

  const updateTask = useCallback(
    async (task: Task): Promise<Task> => {
      const saved: Task = {
        ...task,
        updatedAt: new Date().toISOString(),
      };
      await repo.saveTask(saved);
      setTasks((prev) => sortTasks(prev.map((t) => (t.id === saved.id ? saved : t))));
      return saved;
    },
    [repo, sortTasks]
  );

  const toggleTaskComplete = useCallback(
    async (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return;
      const nowIso = new Date().toISOString();
      await updateTask({
        ...target,
        completed: !target.completed,
        completedAt: !target.completed ? nowIso : null,
      });
    },
    [tasks, updateTask]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      await repo.deleteTask(taskId);
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
    },
    [repo]
  );

  const clearCompletedTasks = useCallback(async () => {
    const completed = tasks.filter((t) => t.completed);
    await Promise.all(completed.map((t) => repo.deleteTask(t.id)));
    setTasks((prev) => prev.filter((t) => !t.completed));
  }, [repo, tasks]);

  // --- Reminder Operations ---
  const createReminder = useCallback(
    async (input: {
      title: string;
      description?: string;
      date: string;
      time: string;
    }): Promise<Reminder> => {
      const nowIso = new Date().toISOString();
      const reminder: Reminder = {
        id: generateId('rem'),
        title: input.title.trim(),
        description: input.description?.trim() ?? '',
        date: input.date,
        time: input.time,
        notified: false,
        dismissed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await repo.saveReminder(reminder);
      setReminders((prev) => sortReminders([...prev, reminder]));
      return reminder;
    },
    [repo, sortReminders]
  );

  const updateReminder = useCallback(
    async (reminder: Reminder): Promise<Reminder> => {
      const saved: Reminder = {
        ...reminder,
        updatedAt: new Date().toISOString(),
      };
      await repo.saveReminder(saved);
      setReminders((prev) => sortReminders(prev.map((r) => (r.id === saved.id ? saved : r))));
      return saved;
    },
    [repo, sortReminders]
  );

  const deleteReminder = useCallback(
    async (reminderId: string) => {
      await repo.deleteReminder(reminderId);
      setReminders((prev) => prev.filter((r) => r.id !== reminderId));
      setActiveAlerts((prev) => prev.filter((a) => a.id !== reminderId));
    },
    [repo]
  );

  const dismissAlert = useCallback(
    async (reminderId: string) => {
      setActiveAlerts((prev) => prev.filter((a) => a.id !== reminderId));
      const target = reminders.find((r) => r.id === reminderId);
      if (target) {
        await updateReminder({ ...target, dismissed: true, notified: true });
      }
    },
    [reminders, updateReminder]
  );

  const snoozeAlert = useCallback(
    async (reminderId: string, minutes = 15) => {
      setActiveAlerts((prev) => prev.filter((a) => a.id !== reminderId));
      const target = reminders.find((r) => r.id === reminderId);
      if (!target) return;
      const snoozed = new Date(Date.now() + minutes * 60000);
      const nextDate = toLocalDateKey(snoozed);
      const nextTime = `${String(snoozed.getHours()).padStart(2, '0')}:${String(
        snoozed.getMinutes()
      ).padStart(2, '0')}`;
      await updateReminder({
        ...target,
        date: nextDate,
        time: nextTime,
        notified: false,
        dismissed: false,
      });
    },
    [reminders, updateReminder]
  );

  const triggerTestAlert = useCallback(
    async (reminder: Reminder) => {
      setActiveAlerts((prev) => {
        if (prev.some((a) => a.id === reminder.id)) return prev;
        return [reminder, ...prev];
      });
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(reminder.title, {
            body: reminder.description || `Reminder scheduled for ${reminder.time}`,
            icon: '/pwa-192x192.png',
          });
        } catch {
          // ignore if notification fails
        }
      }
    },
    []
  );

  return {
    loading,
    error,
    providerName: repo.providerName,
    notes,
    tasks,
    reminders,
    activeAlerts,
    notificationState,
    requestNotificationPermission,
    createNote,
    updateNote,
    togglePinNote,
    deleteNote,
    addLinkToNote,
    removeLinkFromNote,
    attachImagesToNote,
    removeImageFromNote,
    loadImagesForNote,
    createTask,
    updateTask,
    toggleTaskComplete,
    deleteTask,
    clearCompletedTasks,
    createReminder,
    updateReminder,
    deleteReminder,
    dismissAlert,
    snoozeAlert,
    triggerTestAlert,
  };
}
