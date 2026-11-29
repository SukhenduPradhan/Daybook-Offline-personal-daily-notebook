import React from 'react';
import { X } from 'lucide-react';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: '⌘ / Ctrl + K', action: 'Open quick search & command palette' },
  { keys: '1', action: 'Jump to Today dashboard' },
  { keys: '2', action: 'Jump to Rich Notes' },
  { keys: '3', action: 'Jump to To-Do List' },
  { keys: '4', action: 'Jump to Calendar & Reminders' },
  { keys: 'N', action: 'Quick create note, task, or reminder' },
  { keys: 'D', action: 'Toggle light and dark theme' },
  { keys: '?', action: 'Show or hide keyboard shortcuts' },
  { keys: 'Esc', action: 'Close open dialog or image preview' },
];

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/50 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
          <h2 id="shortcuts-title" className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
            Keyboard Shortcuts
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer"
            aria-label="Close keyboard shortcuts"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ul className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-900">
          {SHORTCUTS.map((item) => (
            <li key={item.keys} className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-sm text-zinc-700 dark:text-zinc-300">{item.action}</span>
              <kbd className="font-mono text-xs text-zinc-500 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded px-2 py-0.5 whitespace-nowrap shrink-0 tabular-nums">
                {item.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
