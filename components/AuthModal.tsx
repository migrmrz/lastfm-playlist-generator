'use client';

import { useEffect } from 'react';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onSpotify: () => void;
  error?: string | null;
}

export function AuthModal({ open, onClose, onSpotify, error }: AuthModalProps) {
  useEffect(() => {
    if (!open) return;

    function handleKeydown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeydown);
    return () => window.removeEventListener('keydown', handleKeydown);
  }, [open, onClose]);

  if (!open) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 px-4 backdrop-blur">
      <div className="relative w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl shadow-slate-950/70">
        <button
          type="button"
          aria-label="Close authentication dialog"
          className="absolute right-4 top-4 text-slate-400 transition hover:text-slate-200"
          onClick={onClose}
        >
          ×
        </button>

        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-50">Sign in to continue</h2>
            <p className="mt-1 text-sm text-slate-300">
              Choose a provider to connect your account. Spotify is required to build playlists today;
              additional SSO options will appear here as they are added.
            </p>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-emerald-500 px-4 py-2 text-sm font-semibold text-emerald-950 shadow-lg shadow-emerald-900/40 transition hover:bg-emerald-400"
              onClick={() => {
                onSpotify();
                onClose();
              }}
            >
              Sign in with Spotify
            </button>
            <button
              type="button"
              disabled
              className="flex w-full items-center justify-center gap-2 rounded-full border border-slate-700 px-4 py-2 text-sm font-medium text-slate-400"
            >
              Enterprise SSO (coming soon)
            </button>
          </div>

          {error ? (
            <p className="text-sm text-rose-400">{error}</p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
