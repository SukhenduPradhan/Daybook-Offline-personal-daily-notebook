import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  ImagePlus,
  Link2,
  Pin,
  PinOff,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type { Note, NoteLink, StoredImage } from '../types/notebook';
import {
  extractHostname,
  formatRelativeTimestamp,
  normalizeUrl,
} from '../utils/dateUtils';

interface NotesViewProps {
  notes: Note[];
  selectedNoteId: string | null;
  onSelectNote: (noteId: string | null) => void;
  onCreateNote: () => Promise<Note>;
  onUpdateNote: (note: Note) => Promise<Note>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onTogglePin: (noteId: string) => Promise<void>;
  onAddLink: (noteId: string, link: Omit<NoteLink, 'id'>) => Promise<void>;
  onRemoveLink: (noteId: string, linkId: string) => Promise<void>;
  onAttachImages: (noteId: string, files: File[]) => Promise<StoredImage[]>;
  onRemoveImage: (noteId: string, imageId: string) => Promise<void>;
  loadImagesForNote: (noteId: string) => Promise<StoredImage[]>;
}

interface ImagePreviewItem {
  id: string;
  name: string;
  size: number;
  url: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const NotesView: React.FC<NotesViewProps> = ({
  notes,
  selectedNoteId,
  onSelectNote,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onTogglePin,
  onAddLink,
  onRemoveLink,
  onAttachImages,
  onRemoveImage,
  loadImagesForNote,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'pinned'>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [mobileEditorOpen, setMobileEditorOpen] = useState(false);

  // Active editor local draft state for smooth typing
  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Tags input
  const [tagInput, setTagInput] = useState('');

  // Link composer
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  // Local IndexedDB images
  const [images, setImages] = useState<ImagePreviewItem[]>([]);
  const [lightboxImage, setLightboxImage] = useState<ImagePreviewItem | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const saveTimerRef = useRef<number | null>(null);
  const activeNoteIdRef = useRef<string | null>(null);

  // All unique tags across notes
  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    notes.forEach((n) => n.tags.forEach((t) => tagSet.add(t)));
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b));
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (filterMode === 'pinned' && !n.pinned) return false;
      if (activeTag && !n.tags.includes(activeTag)) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q)) ||
        n.links.some(
          (l) =>
            l.title.toLowerCase().includes(q) || l.url.toLowerCase().includes(q)
        )
      );
    });
  }, [notes, searchQuery, filterMode, activeTag]);

  // Auto-select first note on desktop when none is selected
  useEffect(() => {
    if (!selectedNoteId && notes.length > 0 && window.innerWidth >= 768) {
      onSelectNote(notes[0].id);
    }
  }, [selectedNoteId, notes, onSelectNote]);

  // Sync draft when switching notes
  useEffect(() => {
    if (selectedNote?.id !== activeNoteIdRef.current) {
      activeNoteIdRef.current = selectedNote?.id ?? null;
      setDraftTitle(selectedNote?.title ?? '');
      setDraftContent(selectedNote?.content ?? '');
      setSaveState('idle');
      setConfirmDelete(false);
      setShowLinkForm(false);
      setLinkError(null);
      setTagInput('');
    }
  }, [selectedNote]);

  // Load binary images from IndexedDB for selected note
  useEffect(() => {
    let active = true;
    let createdUrls: string[] = [];

    async function fetchImages() {
      if (!selectedNote) {
        setImages([]);
        return;
      }
      const stored = await loadImagesForNote(selectedNote.id);
      if (!active) return;

      const previews: ImagePreviewItem[] = stored.map((img) => {
        const url = URL.createObjectURL(img.blob);
        createdUrls.push(url);
        return {
          id: img.id,
          name: img.name,
          size: img.size,
          url,
        };
      });
      setImages(previews);
    }

    fetchImages();

    return () => {
      active = false;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [selectedNote?.id, selectedNote?.imageIds.length, loadImagesForNote]);

  // Close lightbox on Escape
  useEffect(() => {
    if (!lightboxImage) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxImage(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxImage]);

  const scheduleSave = (nextTitle: string, nextContent: string) => {
    if (!selectedNote) return;
    setSaveState('saving');
    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }
    const noteSnapshot = selectedNote;
    saveTimerRef.current = window.setTimeout(async () => {
      await onUpdateNote({
        ...noteSnapshot,
        title: nextTitle,
        content: nextContent,
      });
      setSaveState('saved');
    }, 350);
  };

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, []);

  const handleSelectNote = (noteId: string) => {
    onSelectNote(noteId);
    setMobileEditorOpen(true);
  };

  const handleCreateNewNote = async () => {
    const created = await onCreateNote();
    onSelectNote(created.id);
    setMobileEditorOpen(true);
  };

  const handleAddTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNote) return;
    const clean = tagInput
      .trim()
      .toLowerCase()
      .replace(/^#/, '')
      .replace(/\s+/g, '-');
    if (!clean) return;
    if (!selectedNote.tags.includes(clean)) {
      await onUpdateNote({
        ...selectedNote,
        title: draftTitle,
        content: draftContent,
        tags: [...selectedNote.tags, clean],
      });
    }
    setTagInput('');
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    if (!selectedNote) return;
    await onUpdateNote({
      ...selectedNote,
      title: draftTitle,
      content: draftContent,
      tags: selectedNote.tags.filter((t) => t !== tagToRemove),
    });
  };

  const handleAddLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNote) return;
    const normalized = normalizeUrl(linkUrl);
    if (!normalized) {
      setLinkError('Enter a valid web address (for example, example.com).');
      return;
    }
    const cleanTitle = linkTitle.trim() || extractHostname(normalized);
    await onAddLink(selectedNote.id, { title: cleanTitle, url: normalized });
    setLinkTitle('');
    setLinkUrl('');
    setLinkError(null);
    setShowLinkForm(false);
  };

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    if (!selectedNote) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) return;
    await onAttachImages(selectedNote.id, files);
  };

  const handlePaste = async (e: React.ClipboardEvent) => {
    if (!selectedNote) return;
    const items = Array.from(e.clipboardData.items);
    const imageFiles = items
      .filter((item) => item.type.startsWith('image/'))
      .map((item) => item.getAsFile())
      .filter((file): file is File => file !== null);

    if (imageFiles.length > 0) {
      await onAttachImages(selectedNote.id, imageFiles);
    }
  };

  const handleDeleteCurrent = async () => {
    if (!selectedNote) return;
    const deletedId = selectedNote.id;
    await onDeleteNote(deletedId);
    const remaining = notes.filter((n) => n.id !== deletedId);
    onSelectNote(remaining[0]?.id ?? null);
    setMobileEditorOpen(false);
    setConfirmDelete(false);
  };

  return (
    <div className="h-[calc(100vh-120px)] md:h-screen flex flex-col md:flex-row overflow-hidden">
      {/* Left Pane: Notes List */}
      <div
        className={`w-full md:w-80 lg:w-88 shrink-0 border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 flex flex-col h-full ${
          mobileEditorOpen && selectedNote ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-lg font-bold font-display text-zinc-950 dark:text-zinc-50">
              Notes
            </h1>
            <button
              type="button"
              onClick={handleCreateNewNote}
              className="min-h-[40px] px-3.5 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Note</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, tags, links..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none focus:border-blue-600 dark:focus:border-blue-400"
            />
          </div>

          {/* Segmented All / Pinned Filter */}
          <div className="flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`flex-1 min-h-[34px] rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-2xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
              }`}
            >
              All ({notes.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('pinned')}
              className={`flex-1 min-h-[34px] rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'pinned'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-950 dark:text-zinc-50 shadow-2xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-zinc-200'
              }`}
            >
              Pinned ({notes.filter((n) => n.pinned).length})
            </button>
          </div>

          {/* Tag Filter Bar */}
          {allTags.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <button
                type="button"
                onClick={() => setActiveTag(null)}
                className={`min-h-[30px] px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTag === null
                    ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950'
                    : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                }`}
              >
                All tags
              </button>
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                  className={`min-h-[30px] px-2.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTag === tag
                      ? 'bg-blue-600 text-white'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                  }`}
                >
                  #{tag}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scrollable Note List */}
        <div className="flex-1 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-900">
          {filteredNotes.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                No notes found
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                {searchQuery || activeTag
                  ? 'Try adjusting your search or tag filter.'
                  : 'Create your first note to capture thoughts, photos, and reference links.'}
              </p>
            </div>
          ) : (
            filteredNotes.map((note) => {
              const active = note.id === selectedNoteId;
              return (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => handleSelectNote(note.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-zinc-100 dark:bg-zinc-900'
                      : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={`text-sm font-semibold truncate ${
                        active
                          ? 'text-zinc-950 dark:text-zinc-50'
                          : 'text-zinc-900 dark:text-zinc-100'
                      }`}
                    >
                      {note.title || 'Untitled Note'}
                    </p>
                    {note.pinned && (
                      <Pin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                    {note.content || 'No additional text'}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5 text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums truncate">
                    <span>{formatRelativeTimestamp(note.updatedAt)}</span>
                    {note.tags.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">
                          {note.tags.map((t) => `#${t}`).join(' ')}
                        </span>
                      </>
                    )}
                    {note.imageIds.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{note.imageIds.length} img</span>
                      </>
                    )}
                    {note.links.length > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{note.links.length} links</span>
                      </>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Pane: Rich Note Editor */}
      <div
        className={`flex-1 flex flex-col h-full bg-white dark:bg-zinc-950 overflow-hidden ${
          !mobileEditorOpen && selectedNote ? 'hidden md:flex' : 'flex'
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragOver(true);
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragOver(false);
          if (e.dataTransfer.files?.length) {
            handleFilesSelected(e.dataTransfer.files);
          }
        }}
        onPaste={handlePaste}
      >
        {!selectedNote ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <h2 className="text-base font-semibold font-display text-zinc-950 dark:text-zinc-50">
              Select a note or start a new one
            </h2>
            <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400 max-w-sm">
              Attach local images, save titled web links, and organize with tags — stored privately on your device.
            </p>
            <button
              type="button"
              onClick={handleCreateNewNote}
              className="mt-5 min-h-[44px] px-5 py-2.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-sm font-medium hover:bg-zinc-800 dark:hover:bg-white inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Note</span>
            </button>
          </div>
        ) : (
          <>
            {/* Editor Toolbar */}
            <div className="px-4 sm:px-6 py-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileEditorOpen(false)}
                  className="md:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
                  aria-label="Back to notes list"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <span className="text-xs font-mono text-zinc-400 dark:text-zinc-500 tabular-nums truncate">
                  {saveState === 'saving'
                    ? 'Saving...'
                    : `Saved ${formatRelativeTimestamp(selectedNote.updatedAt)}`}
                </span>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) {
                      handleFilesSelected(e.target.files);
                      e.target.value = '';
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[40px] px-3 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  title="Attach local images"
                >
                  <ImagePlus className="w-4 h-4" />
                  <span className="hidden sm:inline">Image</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowLinkForm((prev) => !prev)}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    showLinkForm
                      ? 'bg-blue-600/10 text-blue-600 dark:text-blue-400'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900'
                  }`}
                  title="Add web link"
                >
                  <Link2 className="w-4 h-4" />
                  <span className="hidden sm:inline">Link</span>
                </button>

                <button
                  type="button"
                  onClick={() => onTogglePin(selectedNote.id)}
                  className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                    selectedNote.pinned
                      ? 'text-blue-600 dark:text-blue-400 bg-blue-600/10'
                      : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100'
                  }`}
                  aria-label={selectedNote.pinned ? 'Unpin note' : 'Pin note'}
                  title={selectedNote.pinned ? 'Unpin from Today' : 'Pin to Today'}
                >
                  {selectedNote.pinned ? (
                    <PinOff className="w-4 h-4" />
                  ) : (
                    <Pin className="w-4 h-4" />
                  )}
                </button>

                {confirmDelete ? (
                  <div className="flex items-center gap-1 ml-1">
                    <button
                      type="button"
                      onClick={handleDeleteCurrent}
                      className="min-h-[36px] px-2.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 whitespace-nowrap cursor-pointer"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 whitespace-nowrap cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
                    aria-label="Delete note"
                    title="Delete note"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Scrollable Editor Canvas */}
            <div
              className={`flex-1 overflow-y-auto px-4 sm:px-8 lg:px-12 py-6 sm:py-8 ${
                isDragOver ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/30 dark:bg-blue-950/10' : ''
              }`}
            >
              <div className="max-w-3xl mx-auto space-y-6">
                {/* Title Input */}
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftTitle(val);
                    scheduleSave(val, draftContent);
                  }}
                  placeholder="Note title"
                  className="w-full bg-transparent text-2xl sm:text-3xl font-bold font-display tracking-tight text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-300 dark:placeholder:text-zinc-700 focus:outline-none"
                />

                {/* Tags Editor Row */}
                <div className="flex flex-wrap items-center gap-2 pb-4 border-b border-zinc-100 dark:border-zinc-900">
                  <Tag className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  {selectedNote.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 text-xs text-zinc-600 dark:text-zinc-300 font-medium"
                    >
                      <span>#{tag}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTag(tag)}
                        className="w-5 h-5 flex items-center justify-center rounded text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                        aria-label={`Remove tag ${tag}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  <form onSubmit={handleAddTag} className="inline-flex items-center">
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      placeholder="Add tag..."
                      className="w-28 bg-transparent text-xs text-zinc-700 dark:text-zinc-300 placeholder:text-zinc-400 focus:outline-none focus:w-36 transition-all"
                    />
                  </form>
                </div>

                {/* Inline Link Composer */}
                {showLinkForm && (
                  <form
                    onSubmit={handleAddLinkSubmit}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Save Web Link
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setShowLinkForm(false);
                          setLinkError(null);
                        }}
                        className="text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
                        aria-label="Close link form"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={linkTitle}
                        onChange={(e) => setLinkTitle(e.target.value)}
                        placeholder="Link title (e.g., Design Docs)"
                        className="min-h-[40px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none focus:border-blue-600"
                      />
                      <input
                        type="text"
                        value={linkUrl}
                        onChange={(e) => {
                          setLinkUrl(e.target.value);
                          setLinkError(null);
                        }}
                        placeholder="https://example.com"
                        className="min-h-[40px] px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-950 dark:text-zinc-50 placeholder:text-zinc-400 focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    {linkError && (
                      <p className="text-xs text-red-600 dark:text-red-400">{linkError}</p>
                    )}
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        className="min-h-[38px] px-4 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors cursor-pointer"
                      >
                        Save Link
                      </button>
                    </div>
                  </form>
                )}

                {/* Body Textarea */}
                <textarea
                  value={draftContent}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraftContent(val);
                    scheduleSave(draftTitle, val);
                  }}
                  placeholder="Write your note here... You can also paste or drop local images anywhere in this editor."
                  rows={12}
                  className="w-full min-h-[240px] resize-y bg-transparent text-[15px] leading-relaxed text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 focus:outline-none"
                />

                {/* Saved Links Section */}
                {selectedNote.links.length > 0 && (
                  <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                    <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                      Saved Links ({selectedNote.links.length})
                    </h3>
                    <ul className="divide-y divide-zinc-100 dark:divide-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800">
                      {selectedNote.links.map((lnk) => (
                        <li
                          key={lnk.id}
                          className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900/50 transition-colors"
                        >
                          <a
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-3 min-w-0 flex-1 group"
                          >
                            <ExternalLink className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-zinc-950 dark:text-zinc-50 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate transition-colors">
                                {lnk.title}
                              </p>
                              <p className="text-xs font-mono text-zinc-400 dark:text-zinc-500 truncate">
                                {extractHostname(lnk.url)}
                              </p>
                            </div>
                          </a>
                          <button
                            type="button"
                            onClick={() => onRemoveLink(selectedNote.id, lnk.id)}
                            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
                            aria-label={`Remove link ${lnk.title}`}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Local IndexedDB Image Attachments */}
                {images.length > 0 && (
                  <div className="pt-6 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                        Attached Images ({images.length}) · Stored locally in IndexedDB
                      </h3>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {images.map((img) => (
                        <div
                          key={img.id}
                          className="group relative rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900"
                        >
                          <button
                            type="button"
                            onClick={() => setLightboxImage(img)}
                            className="block w-full aspect-4/3 overflow-hidden cursor-pointer"
                            aria-label={`View image ${img.name}`}
                          >
                            <img
                              src={img.url}
                              alt={img.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
                            />
                          </button>
                          <div className="px-2.5 py-2 flex items-center justify-between gap-2 bg-white dark:bg-zinc-950 border-t border-zinc-100 dark:border-zinc-900">
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                                {img.name}
                              </p>
                              <p className="text-[11px] font-mono text-zinc-400 tabular-nums">
                                {formatBytes(img.size)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveImage(selectedNote.id, img.id)}
                              className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md text-zinc-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer shrink-0"
                              aria-label={`Delete image ${img.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Image Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/85 p-4 backdrop-blur-xs"
          onClick={() => setLightboxImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label={lightboxImage.name}
        >
          <div
            className="relative max-w-4xl max-h-[88vh] flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxImage(null)}
              className="self-end min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-zinc-900/80 text-white hover:bg-zinc-800 cursor-pointer"
              aria-label="Close image preview"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.name}
              referrerPolicy="no-referrer"
              className="max-w-full max-h-[76vh] rounded-xl object-contain"
            />
            <p className="text-xs text-zinc-300 font-mono tabular-nums">
              {lightboxImage.name} · {formatBytes(lightboxImage.size)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
