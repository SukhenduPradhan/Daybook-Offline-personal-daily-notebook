import type { Note, Reminder, StoredImage, Task } from '../types/notebook';
import type { NotebookRepository } from './repository';
import { addDaysToKey, toLocalDateKey } from '../utils/dateUtils';

const DB_NAME = 'daybook-local-db';
const DB_VERSION = 1;
const SEED_FLAG_KEY = 'daybook_seeded_v1';

const STORES = {
  notes: 'notes',
  images: 'images',
  tasks: 'tasks',
  reminders: 'reminders',
} as const;

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted'));
  });
}

export class IndexedDBRepository implements NotebookRepository {
  readonly providerName = 'IndexedDB (Local)';
  private dbPromise: Promise<IDBDatabase> | null = null;

  private openDatabase(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains(STORES.notes)) {
          const noteStore = db.createObjectStore(STORES.notes, { keyPath: 'id' });
          noteStore.createIndex('updatedAt', 'updatedAt', { unique: false });
          noteStore.createIndex('pinned', 'pinned', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.images)) {
          const imageStore = db.createObjectStore(STORES.images, { keyPath: 'id' });
          imageStore.createIndex('noteId', 'noteId', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.tasks)) {
          const taskStore = db.createObjectStore(STORES.tasks, { keyPath: 'id' });
          taskStore.createIndex('dueDate', 'dueDate', { unique: false });
          taskStore.createIndex('completed', 'completed', { unique: false });
        }

        if (!db.objectStoreNames.contains(STORES.reminders)) {
          const reminderStore = db.createObjectStore(STORES.reminders, { keyPath: 'id' });
          reminderStore.createIndex('date', 'date', { unique: false });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        this.dbPromise = null;
        reject(request.error ?? new Error('Failed to open IndexedDB'));
      };
    });

    return this.dbPromise;
  }

  async init(): Promise<void> {
    const db = await this.openDatabase();
    await this.seedInitialDataIfNeeded(db);
  }

  private async seedInitialDataIfNeeded(db: IDBDatabase): Promise<void> {
    try {
      if (localStorage.getItem(SEED_FLAG_KEY) === 'true') return;
    } catch {
      return;
    }

    const existingNotes = await this.getAllFromStore<Note>(db, STORES.notes);
    const existingTasks = await this.getAllFromStore<Task>(db, STORES.tasks);
    const existingReminders = await this.getAllFromStore<Reminder>(db, STORES.reminders);

    if (existingNotes.length > 0 || existingTasks.length > 0 || existingReminders.length > 0) {
      localStorage.setItem(SEED_FLAG_KEY, 'true');
      return;
    }

    const nowIso = new Date().toISOString();
    const today = toLocalDateKey();
    const tomorrow = addDaysToKey(today, 1);
    const inThreeDays = addDaysToKey(today, 3);
    const inFiveDays = addDaysToKey(today, 5);

    // Pick a reminder time safely in the future today so it doesn't fire immediately on arrival
    const futureHour = Math.min(22, Math.max(9, new Date().getHours() + 2));
    const todayReminderTime = `${String(futureHour).padStart(2, '0')}:00`;

    const seedNotes: Note[] = [
      {
        id: 'note_seed_morning_review',
        title: 'Weekly Focus & Reading List',
        content:
          'Keep mornings clear for deep work before checking messages.\n\nKey priorities this week:\n• Finalize Q4 personal budget review and recurring bills\n• Draft outline for weekend cabin itinerary\n• Archive reference links from recent typography research',
        tags: ['focus', 'planning'],
        links: [
          {
            id: 'lnk_seed_1',
            title: 'MDN IndexedDB Reference',
            url: 'https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API',
          },
          {
            id: 'lnk_seed_2',
            title: 'Practical Typography Guide',
            url: 'https://practicaltypography.com/',
          },
        ],
        imageIds: [],
        pinned: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'note_seed_recipe_coffee',
        title: 'Pour-Over Coffee Ratio',
        content:
          '18g medium-fine grind to 300g filtered water at 93°C.\n\n1. Bloom 45g water for 40 seconds with a gentle swirl.\n2. Pour steadily to 180g by 1:15.\n3. Final concentric pour to 300g by 1:50.\n4. Target total drawdown around 2:45.',
        tags: ['daily', 'recipes'],
        links: [],
        imageIds: [],
        pinned: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'note_seed_shortcuts',
        title: 'Daybook Offline Quick Tips',
        content:
          'Everything you write here is stored directly on your device using IndexedDB — no account needed and fully available offline.\n\nTry attaching local photos or screenshots to any note, saving titled reference links, or pressing Cmd/Ctrl + K to jump anywhere instantly.',
        tags: ['reference'],
        links: [],
        imageIds: [],
        pinned: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ];

    const seedTasks: Task[] = [
      {
        id: 'task_seed_1',
        title: 'Review monthly expenses and recurring subscriptions',
        notes: 'Check utilities, cloud storage, and transit pass.',
        dueDate: today,
        priority: 'high',
        completed: false,
        completedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'task_seed_2',
        title: 'Pick up fresh coffee beans and oat milk',
        notes: '',
        dueDate: today,
        priority: 'medium',
        completed: false,
        completedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'task_seed_3',
        title: 'Back up camera SD card to external drive',
        notes: 'Organize by year and trip folder.',
        dueDate: tomorrow,
        priority: 'medium',
        completed: false,
        completedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'task_seed_4',
        title: 'Book annual dental checkup',
        notes: '',
        dueDate: inThreeDays,
        priority: 'low',
        completed: false,
        completedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'task_seed_5',
        title: 'Morning stretch and 20-minute walk',
        notes: '',
        dueDate: today,
        priority: 'low',
        completed: true,
        completedAt: nowIso,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ];

    const seedReminders: Reminder[] = [
      {
        id: 'rem_seed_1',
        title: 'Evening wrap-up & tomorrow plan',
        description: 'Review completed tasks and pick top 3 priorities for tomorrow.',
        date: today,
        time: todayReminderTime,
        notified: false,
        dismissed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'rem_seed_2',
        title: 'Call Mom about weekend dinner',
        description: 'Confirm timing and whether to bring dessert.',
        date: tomorrow,
        time: '18:30',
        notified: false,
        dismissed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      {
        id: 'rem_seed_3',
        title: 'Renew library books before due date',
        description: '',
        date: inFiveDays,
        time: '10:00',
        notified: false,
        dismissed: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
    ];

    const tx = db.transaction([STORES.notes, STORES.tasks, STORES.reminders], 'readwrite');
    for (const note of seedNotes) tx.objectStore(STORES.notes).put(note);
    for (const task of seedTasks) tx.objectStore(STORES.tasks).put(task);
    for (const reminder of seedReminders) tx.objectStore(STORES.reminders).put(reminder);
    await transactionDone(tx);

    try {
      localStorage.setItem(SEED_FLAG_KEY, 'true');
    } catch {
      // Ignore storage quota errors
    }
  }

  private async getAllFromStore<T>(db: IDBDatabase, storeName: string): Promise<T[]> {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    return requestToPromise<T[]>(store.getAll());
  }

  // Notes
  async getNotes(): Promise<Note[]> {
    const db = await this.openDatabase();
    const notes = await this.getAllFromStore<Note>(db, STORES.notes);
    return notes.sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }

  async getNoteById(id: string): Promise<Note | undefined> {
    const db = await this.openDatabase();
    const tx = db.transaction(STORES.notes, 'readonly');
    return requestToPromise<Note | undefined>(tx.objectStore(STORES.notes).get(id));
  }

  async saveNote(note: Note): Promise<Note> {
    const db = await this.openDatabase();
    const tx = db.transaction(STORES.notes, 'readwrite');
    tx.objectStore(STORES.notes).put(note);
    await transactionDone(tx);
    return note;
  }

  async deleteNote(id: string): Promise<void> {
    await this.deleteImagesForNote(id);
    const db = await this.openDatabase();
    const tx = db.transaction(STORES.notes, 'readwrite');
    tx.objectStore(STORES.notes).delete(id);
    await transactionDone(tx);
  }

  // Images
  async getImage(id: string): Promise<StoredImage | undefined> {
    const db = await this.openDatabase();
    const tx = db.transaction(STORES.images, 'readonly');
    return requestToPromise<StoredImage | undefined>(tx.objectStore(STORES.images).get(id));
  }

  async getImagesForNote(noteId: string): Promise<StoredImage[]> {
    const db = await this.openDatabase();
    const tx = db.transaction(STORES.images, 'readonly');
    const index = tx.objectStore(STORES.images).index('noteId');
    const images = await requestToPromise<StoredImage[]>(index.getAll(noteId));
    return images.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async saveImage(image: StoredImage): Promise<StoredImage> {
    const db = await this.openDatabase();
    const tx = db.transaction(STORES.images, 'readwrite');
    tx.objectStore(STORES.images).put(image);
    await transactionDone(tx);
    return image;
  }

  async deleteImage(id: string): Promise<void> {
    const db = await this.openDatabase();
    const tx = db.transaction(STORES.images, 'readwrite');
    tx.objectStore(STORES.images).delete(id);
    await transactionDone(tx);
  }

  async deleteImagesForNote(noteId: string): Promise<void> {
    const images = await this.getImagesForNote(noteId);
    if (images.length === 0) return;
    const db = await this.openDatabase();
    const tx = db.transaction(STORES.images, 'readwrite');
    const store = tx.objectStore(STORES.images);
    for (const img of images) {
      store.delete(img.id);
    }
    await transactionDone(tx);
  }

  // Tasks
  async getTasks(): Promise<Task[]> {
    const db = await this.openDatabase();
    const tasks = await this.getAllFromStore<Task>(db, STORES.tasks);
    return tasks.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }

  async saveTask(task: Task): Promise<Task> {
    const db = await this.openDatabase();
    const tx = db.transaction(STORES.tasks, 'readwrite');
    tx.objectStore(STORES.tasks).put(task);
    await transactionDone(tx);
    return task;
  }

  async deleteTask(id: string): Promise<void> {
    const db = await this.openDatabase();
    const tx = db.transaction(STORES.tasks, 'readwrite');
    tx.objectStore(STORES.tasks).delete(id);
    await transactionDone(tx);
  }

  // Reminders
  async getReminders(): Promise<Reminder[]> {
    const db = await this.openDatabase();
    const reminders = await this.getAllFromStore<Reminder>(db, STORES.reminders);
    return reminders.sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) return dateCmp;
      return a.time.localeCompare(b.time);
    });
  }

  async saveReminder(reminder: Reminder): Promise<Reminder> {
    const db = await this.openDatabase();
    const tx = db.transaction(STORES.reminders, 'readwrite');
    tx.objectStore(STORES.reminders).put(reminder);
    await transactionDone(tx);
    return reminder;
  }

  async deleteReminder(id: string): Promise<void> {
    const db = await this.openDatabase();
    const tx = db.transaction(STORES.reminders, 'readwrite');
    tx.objectStore(STORES.reminders).delete(id);
    await transactionDone(tx);
  }
}
