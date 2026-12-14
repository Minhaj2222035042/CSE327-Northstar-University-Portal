import { useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useSession } from '../auth/SessionContext';

export function useEnrollment(refresh) {
  const { api } = useSession();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  function confirm(section, dropping = false) {
    const action = dropping ? 'Drop' : 'Register';
    Alert.alert(`${action} ${section.code}?`, `${section.title} · Section ${section.section}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: action, style: dropping ? 'destructive' : 'default', onPress: async () => {
        if (pending.current) return;
        pending.current = true;
        setBusy(true);
        setMessage('');
        try {
          if (dropping) {
            await api(`/registrations/${encodeURIComponent(section.id)}/drop`, { method: 'PATCH' });
          } else {
            await api('/registrations', { method: 'POST', body: { sectionIds: [section.id] } });
          }
          setMessage(dropping ? `${section.code} dropped.` : `Registration saved for ${section.code}.`);
        } catch (error) {
          setMessage(error.message);
        } finally {
          await refresh();
          pending.current = false;
          setBusy(false);
        }
      } },
    ]);
  }
  return { confirm, busy, message };
}
