import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';

/**
 * Leaving a screen on purpose after a create or a delete, past the unsaved-changes guard.
 *
 * The form is still "dirty" at the moment the API answers, so a plain `navigate` would be stopped by
 * `UnsavedGuard`. `leave(path)` first marks the screen as leaving (pass `when={dirty && !leaving}` to
 * the guard) and moves on only after that has been drawn. Call it in the screen that renders the guard.
 */
export function useLeave() {
  const navigate = useNavigate();
  const [target, setTarget] = useState<string | null>(null);
  useEffect(() => {
    if (target !== null) void navigate(target);
  }, [target, navigate]);
  return { leaving: target !== null, leave: setTarget };
}
