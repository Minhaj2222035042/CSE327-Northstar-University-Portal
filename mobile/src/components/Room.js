import { useState } from 'react';
import { Modal, ScrollView, Text, TextInput, View } from 'react-native';
import { Button, Card, Message, Page, styles, colors } from './ui';
import { usePortal } from '../hooks/useResource';

export function Room({ section: s }) {
  const [mode, setMode] = useState('');
  const r = s.classroom || {};
  const close = () => setMode('');
  const location = <>
    <Text style={styles.label}>🚪 Room {s.room || 'TBA'} · 🏢 {r.building || 'Building TBA'} · 🔢 Floor {r.floor || 'TBA'}</Text>
    {s.roomChangedAt && <Text style={styles.label}>Room updated {String(s.roomChangedAt).slice(0,10)}</Text>}
  </>;
  return <View style={{ gap: 8 }}>
    {location}
    <View style={styles.row}>
      <Button secondary label="Room Details" onPress={() => setMode('details')} />
      <Button secondary label="How to Get There" onPress={() => setMode('route')} />
    </View>
    {!!mode && <Modal animationType="slide" onRequestClose={close}>
      <ScrollView contentContainerStyle={{ padding: 24, paddingVertical: 48, gap: 16 }}>
        <Button secondary label="Close" onPress={close} />
        <Text style={styles.heading}>{s.code} · Section {s.section}</Text>
        <Text style={styles.body}>{s.title} · {s.facultyName || 'Faculty TBA'}</Text>
        <Text style={styles.body}>🕒 {s.schedule || 'Schedule TBA'}</Text>
        {location}
        <Text style={styles.body}>📍 {r.description || 'Location description unavailable.'}</Text>
        {mode === 'details' ? <Button label="How to Get There" onPress={() => setMode('route')} /> : <>
          <Text style={styles.heading}>🧭 How to Get There</Text>
          {r.steps?.length ? <>
            <Text style={styles.label}>From {r.start}</Text>
            {r.steps.map((step,i) => <Text key={i} style={styles.body}>{i+1}. {step}</Text>)}
          </> : <Message text="Navigation instructions are not available for this classroom." />}
          {Object.entries({ landmarks:'Landmarks', elevator:'🛗 Elevator', stairs:'↗ Stairs', accessibility:'♿ Accessibility',
            walkingTime:'Walking time' }).map(([k,label]) => r[k] ? <Text key={k} style={styles.body}>{label} · {r[k]}</Text> : null)}
        </>}
      </ScrollView>
    </Modal>}
  </View>;
}

export function RoomFinder() {
  const resource = usePortal();
  const [query,setQuery] = useState('');
  const [filters,setFilters] = useState({});
  const sections = resource.data?.sections.filter(s => s.active) || [];
  const visible = sections.filter(s => [s.code,s.room,s.classroom?.building].some(v =>
    v?.toLowerCase().replace(/\s/g,'').includes(query.toLowerCase().replace(/\s/g,''))) &&
    Object.entries(filters).every(([k,v]) => !v || s.classroom?.[k] === v));
  return <Page resource={resource}>
    <TextInput accessibilityLabel="Search classrooms" placeholder="Room, course code or building"
      style={{ borderColor: colors.muted, borderWidth: 1, borderRadius: 12, padding: 14, color: colors.navy }}
      value={query} onChangeText={setQuery} />
    {['building','floor'].map(k => <ScrollView horizontal key={k} contentContainerStyle={{gap:8}}>
      {['', ...new Set(sections.map(s => s.classroom?.[k]).filter(Boolean))].map(v =>
        <Button key={v} label={v || 'All '+k+'s'} secondary={(filters[k] || '') !== v}
          onPress={() => setFilters({...filters,[k]:v})} />)}
    </ScrollView>)}
    {resource.data && !visible.length && <Message text="No matching sections." />}
    {visible.map(s => <Card key={s.id}>
      <Text style={styles.label}>{s.code} · Section {s.section}</Text>
      <Text style={styles.heading}>{s.title}</Text>
      <Text style={styles.body}>🕒 {s.schedule || 'Schedule TBA'} {s.semester}</Text>
      <Room section={s} />
    </Card>)}
  </Page>;
}
