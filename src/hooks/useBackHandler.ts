import { useEffect, useRef } from 'react';
import { registerBackHandler } from '../lib/backHandler';

export function useBackHandler(enabled: boolean, handler: () => void): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!enabled) return undefined;
    return registerBackHandler(() => handlerRef.current());
  }, [enabled]);
}
