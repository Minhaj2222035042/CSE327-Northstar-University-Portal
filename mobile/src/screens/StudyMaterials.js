import { useState } from 'react';
import { Alert, Text, TextInput } from 'react-native';
import * as FS from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useSession } from '../auth/SessionContext';
import { useResource } from '../hooks/useResource';
import { Button, Card, Message, Page, styles } from '../components/ui';

export default function StudyMaterials() {
  const { session } = useSession();
  const resource = useResource('/materials');
  const [selected, select] = useState('');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState('');
  const sections = resource.data?.sections || [];
  const id = sections.find(s => s.section_id === selected)?.section_id || sections[0]?.section_id;
  const rows = resource.data?.materials.filter(m => m.section_id === id &&
    (m.title + ' ' + m.lecture_number).toLowerCase().includes(search.trim().toLowerCase())) || [];

  async function download(m) {
    setBusy(m.material_id);
    const base = process.env.EXPO_PUBLIC_API_URL.trim().replace(/\/+$/, '').replace(/\/api$/i, '');
    const file = FS.cacheDirectory + Date.now() + '-' + m.original_file_name.replace(/[^a-zA-Z0-9_.-]/g, '_');
    try {
      const result = await FS.downloadAsync(base + '/api/materials/' + m.material_id + '/download', file,
        { headers: { Authorization: 'Bearer ' + session.token } });
      if (result.status !== 200) throw new Error();
      await Sharing.shareAsync(file, { mimeType: m.file_type, dialogTitle: 'Open or save material' });
    } catch {
      await FS.deleteAsync(file, { idempotent: true }).catch(() => {});
      Alert.alert('Cannot open file', 'Refresh materials and check your connection or installed document apps.');
    } finally {
      setBusy('');
    }
  }

  return <Page resource={resource}>
    {resource.data && !id && <Message text="No enrolled courses." />}
    {sections.map(s => <Button key={s.section_id} secondary={id !== s.section_id} selected={id === s.section_id}
      label={s.course_code + ' · Section ' + s.section_number + ' · ' + s.semester}
      onPress={() => { select(s.section_id); setSearch(''); }} />)}
    {!!id && <TextInput style={styles.input} placeholder="Search by title or lecture number" value={search} onChangeText={setSearch} />}
    {!!id && !rows.length && <Message text={search ? 'No matching materials.' : 'No materials uploaded yet.'} />}
    {rows.map(m => <Card key={m.material_id}>
      <Text style={styles.label}>{m.lecture_number}</Text>
      <Text style={styles.heading}>{m.title}</Text>
      {!!m.description && <Text style={styles.body}>{m.description}</Text>}
      <Text style={styles.body}>{m.faculty_name} · {m.uploaded_at.slice(0,10)}</Text>
      <Text style={styles.body}>{m.original_file_name}</Text>
      <Button disabled={!!busy} label={busy === m.material_id ? 'Downloading…' : 'Download and share'} onPress={() => download(m)} />
    </Card>)}
  </Page>;
}
