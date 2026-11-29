import React from 'react';
import { Bell, Clock, X } from 'lucide-react';
import type { Reminder } from '../types/notebook';
import { formatTime12h } from '../utils/dateUtils';

interface ReminderAlertsProps {
  alerts: Reminder[];
  onDismiss: (id: string) => void;
  onSnooze: (id: string, minutes?: number) => void;
}

export const ReminderAlerts: React.FC<ReminderAlertsProps> = ({
  alerts,
  onDismiss,
  onSnooze,
}) => {
  if (alerts.length === 0) return null;

  return (
    <div
      aria-live="assertive"
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 space-y-2.5 pointer-events-none"
    >
      {alerts.map((alert) => (
        <div
          key={alert.id}
          role="alert"
          className="pointer-events-auto rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-4 shadow-lg"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                <Bell className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-blue-600 dark:text-blue-400 font-mono tabular-nums">
                  Reminder due · {formatTime12h(alert.time)}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-50 break-words">
                  {alert.title}
                </p>
                {alert.description && (
                  <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                    {alert.description}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(alert.id)}
              className="min-h-[36px] min-w-[36px] -mt-1 -mr-1 flex items-center justify-center rounded-lg text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 cursor-pointer shrink-0"
              aria-label="Dismiss reminder"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onSnooze(alert.id, 15)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Snooze 15m</span>
            </button>
            <button
              type="button"
              onClick={() => onDismiss(alert.id)}
              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-white whitespace-nowrap cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
