import { useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { useSession } from '../auth/SessionContext';
import { Button, Card, colors, Message, Metric, Page, styles } from '../components/ui';
import { usePortal } from '../hooks/useResource';
import { attendancePercent, publishedGrades, studentAttendance } from '../services/academics';
import { formatTuition, tuitionSummary } from '../services/tuition';

export function Records({ navigation }) {
  return <Page>
    <Button label="Study Materials" onPress={() => navigation.navigate('Study Materials')} />
    <Button label="Attendance" onPress={() => navigation.navigate('Attendance')} />
    <Button label="Grade sheet" onPress={() => navigation.navigate('Grades')} />
    <Button label="Tuition and payments" onPress={() => navigation.navigate('Billing')} secondary />
  </Page>;
}

export function Attendance() {
  const { session } = useSession();
  const resource = usePortal();
  const rows = resource.data ? studentAttendance(resource.data, session.user.id) : [];
  return <Page resource={resource}>
    {resource.data && !rows.length && <Message text="No registered courses have attendance to display." />}
    {rows.map(({ section, sessions, present, late, absent }) => <Card key={section.id}>
      <Text accessibilityRole="header" style={styles.heading}>{section.code} · {section.title}</Text>
      <AttendanceProgress present={present + late} total={sessions.length} />
      <Text style={styles.body}>{sessions.length} classes · {present} present · {late} late · {absent} missed</Text>
      {sessions.map((meeting, index) => <Text key={`${meeting.date}:${index}`} style={styles.body}>
        {meeting.date} · {meeting.status}
      </Text>)}
    </Card>)}
  </Page>;
}

function AttendanceProgress({ present, total }) {
  if (!total) return <Text style={styles.body}>No marks</Text>;
  const percent = (present / total) * 100;
  const color = percent >= 90 ? '#047857' : percent >= 75 ? '#92400e' : colors.danger;
  return <>
    <Text style={[styles.label, { color }]}>{attendancePercent(present, total)}</Text>
    <View accessible accessibilityRole="progressbar" accessibilityLabel="Attendance"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(percent) }} style={recordStyles.progress}>
      <View style={[recordStyles.fill, { backgroundColor: color, width: `${percent}%` }]} />
    </View>
  </>;
}

export function Grades() {
  const { session } = useSession();
  const resource = usePortal();
  const data = resource.data;
  const id = session.user.id;
  const summary = data?.academicSummaries.find(row => row.studentId === id);
  const grades = data ? publishedGrades(data, id) : [];
  return <Page resource={resource}>
    {data && !grades.length && <Message text="No grades have been published." />}
    {grades.length > 0 && <>
      <Card>
        <Text style={styles.heading}>Cumulative GPA {summary?.cgpa?.toFixed(2) ?? 'Unavailable'}</Text>
        <Text style={styles.body}>{summary?.completedCredits ?? 'Unavailable'} completed credits</Text>
      </Card>
      {summary?.semesters.map(term => <Card key={term.semester}>
        <Text accessibilityRole="header" style={styles.heading}>{term.semester}</Text>
        <Text style={styles.label}>GPA {term.gpa?.toFixed(2) ?? 'Unavailable'} · {term.completedCredits} completed credits</Text>
        {grades.filter(row => row.semester === term.semester).map(({ section, grade, points }) =>
          <Text key={section.id} style={styles.body}>
            {section.code} · {section.title} · {section.credits ?? 'Unknown'} credits · {grade} ({points.toFixed(1)} points)
          </Text>)}
      </Card>)}
    </>}
  </Page>;
}

export function Billing() {
  const resource = usePortal();
  const data = resource.data;
  const payments = data?.studentPayments || [];
  const invoices = data?.studentInvoices || [];
  const totals = data ? tuitionSummary(data) : null;
  return <Page resource={resource}>
    {data && <>
      <Card>
        <Text accessibilityRole="header" style={styles.heading}>Tuition fee ledger</Text>
        <View style={styles.metrics}>
          <Metric label="Total payable" value={formatTuition(totals.payable)} />
          <Metric label="Verified payments" value={formatTuition(totals.paid)} />
          <Metric label="Outstanding balance" value={formatTuition(totals.outstanding)} />
        </View>
        {invoices.map(row => <Text key={row.id} style={styles.body}>{row.description} · {formatTuition(row.amount)} · {row.status}</Text>)}
        {data.capabilities.invoices && !invoices.length && <Text style={styles.body}>No invoices on file.</Text>}
      </Card>
      <Text accessibilityRole="header" style={styles.heading}>Payment history</Text>
      {!payments.length && <Message text="No payments on file." />}
      {payments.map(row => <Card key={row.id}>
        <Text style={styles.label}>{row.status} · {formatTuition(row.amount)}</Text>
        <Text style={styles.body}>{row.date}{row.reference ? ` · ${row.reference}` : ''}</Text>
        {row.note && <Text style={styles.body}>{row.note}</Text>}
      </Card>)}
    </>}
  </Page>;
}

export function Profile() {
  const resource = usePortal();
  const { session: { user }, signOut } = useSession();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const profile = resource.data?.students.find(row => row.id === user.id);
  const name = profile?.name || user.name || user.id;
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase();
  function confirmLogout() {
    Alert.alert('Sign out?', 'You will need your Student ID and password to sign in again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', onPress: async () => {
        setError('');
        setBusy(true);
        try { await signOut(); }
        catch (failure) { setError(failure.message); }
        finally { setBusy(false); }
      } },
    ]);
  }
  return <Page resource={resource}>
    <Card>
      <View style={styles.row}>
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={recordStyles.avatar}>
          <Text style={recordStyles.initials}>{initials}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={styles.heading}>{name}</Text>
          <Text style={styles.label}>{user.id}</Text>
        </View>
      </View>
      {profile?.department && <Text style={styles.body}>{profile.department}</Text>}
      {profile?.email && <Text style={styles.body}>{profile.email}</Text>}
      {profile?.phone && <Text style={styles.body}>{profile.phone}</Text>}
    </Card>
    {error && <Text accessibilityRole="alert" style={styles.body}>{error}</Text>}
    <Button label={busy ? 'Signing out…' : 'Sign out'} onPress={confirmLogout} disabled={busy} secondary />
  </Page>;
}

const recordStyles = StyleSheet.create({
  progress: { height: 8, borderRadius: 4, backgroundColor: colors.border, overflow: 'hidden' },
  fill: { height: '100%' },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.teal, justifyContent: 'center', alignItems: 'center' },
  initials: { color: colors.white, fontSize: 22, fontWeight: '700' },
});
