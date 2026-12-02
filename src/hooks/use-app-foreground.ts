import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** Don't refetch more often than this, however often the app is switched to. */
const MIN_INTERVAL_MS = 15_000;

/**
 * Calls `onForeground` when the user comes back to the app: switching back
 * to it on iOS/Android, or back to the tab on web (react-native-web's
 * AppState follows page visibility). Keeps data changed on another device
 * (draws, studied talks) from going stale until a full reload.
 */
export function useAppForeground(onForeground: () => void) {
  const callbackRef = useRef(onForeground);
  useEffect(() => {
    callbackRef.current = onForeground;
  }, [onForeground]);

  useEffect(() => {
    let last = Date.now();
    let previous = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      const cameBack = next === 'active' && previous !== 'active';
      previous = next;
      if (!cameBack || Date.now() - last < MIN_INTERVAL_MS) return;
      last = Date.now();
      callbackRef.current();
    });
    return () => sub.remove();
  }, []);
}
