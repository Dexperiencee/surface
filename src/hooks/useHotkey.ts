import { useEffect, useRef } from 'react';

/**
 * Registers a single-key shortcut. Ignored while typing in a field unless
 * `allowInInputs` is set (useful for Escape).
 *
 * Listener churn prevention (issue #408):
 * The `handler` callback is captured in a ref so its identity does not appear
 * in the effect dependency array. The effect only re-runs — and therefore only
 * removes and re-adds the DOM listener — when `key`, `allowInInputs`, or
 * `enabled` changes. Callers may pass an inline arrow function without
 * wrapping it in `useCallback` and no duplicate listeners will be created.
 */
export function useHotkey(
  key: string,
  handler: (e: KeyboardEvent) => void,
  opts: { allowInInputs?: boolean; enabled?: boolean } = {},
) {
  const ref = useRef(handler);
  ref.current = handler;
  const { allowInInputs = false, enabled = true } = opts;

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== key || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const typing = target?.closest('input, textarea, select, [contenteditable="true"]');
      if (typing && !allowInInputs) return;
      ref.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [key, allowInInputs, enabled]);
}
