import { useCallback, useEffect, useRef } from 'react';

export function useSafeTimers() {
  const mountedRef = useRef(true);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      if (mountedRef.current) fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  const deactivateAndClear = useCallback(() => {
    mountedRef.current = false;
    clearTimers();
  }, [clearTimers]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, [clearTimers]);

  return { mountedRef, clearTimers, scheduleTimeout, deactivateAndClear };
}
