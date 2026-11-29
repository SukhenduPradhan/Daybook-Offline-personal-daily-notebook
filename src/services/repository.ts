import type { Note, Reminder, StoredImage, Task } from '../types/notebook';

/**
 * Storage abstraction layer for Daybook.
 *
 * The default implementation (`IndexedDBRepository`) persists all notes,
 * binary image blobs, tasks, and reminders locally in the browser's IndexedDB.
 *
 * To add live cloud sync later (e.g., Firebase Firestore + Storage or Supabase),
 * implement this interface in a new repository class and pass it to
 * `setNotebookRepository()` in `src/services/dataService.ts`.
 */
export interface NotebookRepository {
  readonly providerName: string;

  // Lifecycle
  init(): Promise<void>;

  // Notes
  getNotes(): Promise<Note[]>;
  getNoteById(id: string): Promise<Note | undefined>;
  saveNote(note: Note): Promise<Note>;
  deleteNote(id: string): Promise<void>;

  // Local Image Blobs (associated with notes)
  getImage(id: string): Promise<StoredImage | undefined>;
  getImagesForNote(noteId: string): Promise<StoredImage[]>;
  saveImage(image: StoredImage): Promise<StoredImage>;
  deleteImage(id: string): Promise<void>;
  deleteImagesForNote(noteId: string): Promise<void>;

  // Tasks
  getTasks(): Promise<Task[]>;
  saveTask(task: Task): Promise<Task>;
  deleteTask(id: string): Promise<void>;

  // Reminders
  getReminders(): Promise<Reminder[]>;
  saveReminder(reminder: Reminder): Promise<Reminder>;
  deleteReminder(id: string): Promise<void>;
}
