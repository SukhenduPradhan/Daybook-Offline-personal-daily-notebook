export type NavSection = 'today' | 'notes' | 'tasks' | 'calendar';

export type TaskPriority = 'low' | 'medium' | 'high';

export interface NoteLink {
  id: string;
  title: string;
  url: string;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  tags: string[];
  links: NoteLink[];
  imageIds: string[];
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StoredImage {
  id: string;
  noteId: string;
  name: string;
  mimeType: string;
  blob: Blob;
  size: number;
  createdAt: string;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  dueDate: string | null; // YYYY-MM-DD
  priority: TaskPriority;
  completed: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Reminder {
  id: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  notified: boolean;
  dismissed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotebookSnapshot {
  notes: Note[];
  tasks: Task[];
  reminders: Reminder[];
}
