import { useEffect } from 'react';

interface Shortcuts {
  onPause?: () => void;
  onReset?: () => void;
  onExport?: () => void;
}

export function useKeyboardShortcuts({ onPause, onReset, onExport }: Shortcuts) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      switch (e.code) {
        case 'Space':
          e.preventDefault();
          onPause?.();
          break;
        case 'KeyR':
          onReset?.();
          break;
        case 'KeyE':
          onExport?.();
          break;
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onPause, onReset, onExport]);
}
