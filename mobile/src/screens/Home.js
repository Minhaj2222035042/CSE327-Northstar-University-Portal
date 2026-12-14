import { Text, View } from 'react-native';
import { useSession } from '../auth/SessionContext';
import { Button, Card, colors, Page, styles } from '../components/ui';
import { usePortal } from '../hooks/useResource';
import { attendancePercent, enrolledSections, nextClass, studentAttendance } from '../utils/portal';

export default function Home({ navigation }) {
  const resource = usePortal();
  const { session: { user } } = useSession();
  const data = resource.data;
  const profile = data?.students.find(row => row.id === user.id);
  const sections = data ? enrolledSections(data, user.id) : [];
  const terms = [...new Set(sections.filter(row => row.active).map(row => row.semester).filter(Boolean))];
  const attendance = data ? studentAttendance(data, user.id) : [];
  const academic = data?.academicSummaries.find(row => row.studentId === user.id);
  const termGpa = terms.length === 1 ? academic?.semesters.find(row => row.semester === terms[0])?.gpa : null;
  const upcoming = nextClass(sections);
  return <Page resource={resource}>
    <View style={styles.hero}>
      <Text style={[styles.label, { color: colors.cyan }]}>{user.id}{profile?.department ? ` · ${profile.department}` : ''}</Text>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.white }]}>{profile?.name || user.name}</Text>
      {terms.length > 0 && <Text style={[styles.body, { color: colors.white }]}>{terms.join(' · ')}</Text>}
    </View>
    {data && <>
      <Card>
        <Text style={styles.heading}>Registration</Text>
        <Text style={styles.body}>{sections.length} registered course(s) · {sections.every(row => row.credits != null) ? sections.reduce((sum, row) => sum + row.credits, 0) : 'Unknown'} credits</Text>
        <Text style={styles.body}>{upcoming ? `Next weekly class: ${upcoming.code} · ${upcoming.schedule}` : 'No upcoming weekly class times are available.'}</Text>
      </Card>
      <Card>
        <Text style={styles.heading}>Academic progress</Text>
        <Text style={styles.body}>GPA {termGpa?.toFixed(2) ?? 'Unavailable'} · CGPA {academic?.cgpa?.toFixed(2) ?? 'Unavailable'}</Text>
        <Text style={styles.body}>Attendance {attendancePercent(attendance.reduce((sum, row) => sum + row.present, 0),
          attendance.reduce((sum, row) => sum + row.sessions.length, 0))}</Text>
        <Text style={styles.body}>{data.studentPayments.filter(row => row.status === 'Verified').length} verified payment(s)</Text>
      </Card>
    </>}
    <View style={styles.row}>
      <Button label="Browse courses" onPress={() => navigation.navigate('Courses')} />
      <Button label="Course advisor" onPress={() => navigation.navigate('Advisor')} secondary />
      <Button label="Billing" onPress={() => navigation.navigate('Billing')} secondary />
    </View>
  </Page>;
}
