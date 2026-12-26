import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useSession } from '../auth/SessionContext';

export function useResource(path, key) {
  const { api } = useSession();
  const request = useRef(null);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    try {
      const result = await api(path, { signal: controller.signal });
      if (!controller.signal.aborted) setData(key ? result[key] : result);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure.message);
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }, [api, path, key]);
  useFocusEffect(useCallback(() => {
    void refresh();
    const timer = ['/portal', '/student/ai/analysis'].includes(path)
      ? setInterval(refresh, 30000) : null;
    return () => {
      clearInterval(timer);
      request.current?.abort();
    };
  }, [refresh, path]));
  return { data, busy, error, refresh };
}

export const usePortal = () => useResource('/portal', 'data');
