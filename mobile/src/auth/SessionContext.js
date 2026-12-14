import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { request } from '../api/client';
import { studentSession } from './validation';

const tokenKey = 'northstar.student.session';
const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [session, setSession] = useState(null);
  const [status, setStatus] = useState('restoring');
  const [message, setMessage] = useState('');
  const current = useRef(null);
  const signingOut = useRef(null);

  const clear = useCallback((reason) => {
    current.current = null;
    setSession(null);
    setStatus('ready');
    setMessage(reason);
  }, []);

  const restore = useCallback(async () => {
    setStatus('restoring');
    setMessage('');
    try {
      const token = await SecureStore.getItemAsync(tokenKey);
      if (token) {
        const { user } = await request('/auth/me', { token });
        const restored = studentSession(user, token);
        current.current = restored;
        setSession(restored);
      }
      setStatus('ready');
    } catch (error) {
      if ([401, 403].includes(error.status)) {
        await SecureStore.deleteItemAsync(tokenKey).catch(() => {});
        clear('Your session ended. Sign in again.');
      } else {
        setMessage(error.message);
        setStatus('retry');
      }
    }
  }, [clear]);

  useEffect(() => { void restore(); }, [restore]);

  async function signIn(userId, password) {
    await signingOut.current;
    const result = await request('/auth/mobile/login', { method: 'POST', body: { userId: userId.trim(), password } });
    const next = studentSession(result.user, result.token);
    try {
      await SecureStore.setItemAsync(tokenKey, next.token);
    } catch {
      await request('/auth/logout', { token: next.token, method: 'POST' }).catch(() => {});
      throw new Error('Android could not store your session securely. Try again.');
    }
    current.current = next;
    setSession(next);
    setMessage('');
  }

  function signOut() {
    if (signingOut.current) return signingOut.current;
    const token = current.current?.token;
    signingOut.current = (async () => {
      let deleted = true;
      let revoked = !token;
      try {
        await SecureStore.deleteItemAsync(tokenKey);
      } catch {
        deleted = false;
      }
      if (token) {
        try {
          await request('/auth/logout', { method: 'POST', token });
          revoked = true;
        } catch {
          // Offline logout can still clear the locally stored session.
        }
      }
      if (!deleted && !revoked) throw new Error('Could not clear your session. Try signing out again.');
      clear('');
    })().finally(() => { signingOut.current = null; });
    return signingOut.current;
  }

  const api = useCallback(async (path, options) => {
    const active = current.current;
    if (!active) throw new Error('Sign in to continue.');
    try {
      return await request(path, { ...options, token: active.token });
    } catch (error) {
      if ([401, 403].includes(error.status) && current.current === active && !signingOut.current) {
        signingOut.current = SecureStore.deleteItemAsync(tokenKey).catch(() => {}).finally(() => {
          signingOut.current = null;
        });
        clear('Your session ended. Sign in again.');
      }
      throw error;
    }
  }, [clear]);

  return <SessionContext.Provider value={{ session, status, message, signIn, signOut, restore, api }}>
    {children}
  </SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
