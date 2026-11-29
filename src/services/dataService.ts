import type { NotebookRepository } from './repository';
import { IndexedDBRepository } from './indexedDbRepository';

let activeRepository: NotebookRepository = new IndexedDBRepository();

/**
 * Returns the active data repository.
 * Defaults to local IndexedDB; swap via `setNotebookRepository()` when plugging
 * in a remote backend such as Firebase or Supabase.
 */
export function getNotebookRepository(): NotebookRepository {
  return activeRepository;
}

export function setNotebookRepository(repository: NotebookRepository): void {
  activeRepository = repository;
}
