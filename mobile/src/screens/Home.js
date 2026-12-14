import { Text, View } from 'react-native';
import { useSession } from '../auth/SessionContext';
import { Button, Card, colors, Metric, Page, styles } from '../components/ui';
import { usePortal } from '../hooks/useResource';
import { attendancePercent, enrolledSections, formatMeetingTime, formatTuition, studentAttendance, tuitionSummary, upcomingClasses } from '../utils/portal';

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
  const upcoming = upcomingClasses(sections);
  return <Page resource={resource}>
    <View style={styles.hero}>
      <Text style={[styles.label, { color: colors.cyan }]}>{user.id}{profile?.department ? ` · ${profile.department}` : ''}</Text>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.white }]}>{profile?.name || user.name}</Text>
      {data && <Text style={[styles.body, { color: colors.white }]}>
        {terms.length === 1 ? `Semester · ${terms[0]}` : terms.length ? `Registered terms · ${terms.join(' · ')}` : 'Semester unavailable'}
      </Text>}
    </View>
    {data && <>
      <Card>
        <Text accessibilityRole="header" style={styles.heading}>Academic progress</Text>
        <View style={styles.metrics}>
          <Metric label="CGPA" value={academic?.cgpa?.toFixed(2) ?? 'Unavailable'} />
          <Metric label="Semester GPA" value={termGpa?.toFixed(2) ?? 'Unavailable'} />
          <Metric label="Completed credits" value={academic?.completedCredits ?? 'Unavailable'} />
          <Metric label="Attendance" value={attendancePercent(attendance.reduce((sum, row) => sum + row.present, 0),
            attendance.reduce((sum, row) => sum + row.sessions.length, 0))} />
        </View>
      </Card>
      <Card>
        <Text accessibilityRole="header" style={styles.heading}>Upcoming classes</Text>
        {upcoming.length === 0 && <Text style={styles.body}>No weekly meeting times are available.</Text>}
        {upcoming.map((meeting, index) => <View key={`${meeting.section.id}-${meeting.day}-${meeting.start}-${index}`}>
          <Text style={styles.label}>{meeting.section.code} · {meeting.section.title}</Text>
          <Text style={styles.body}>{meeting.dayLabel} · {formatMeetingTime(meeting)}{meeting.section.room ? ` · Room ${meeting.section.room}` : ''}</Text>
        </View>)}
        <Button label="View timetable" onPress={() => navigation.navigate('Schedule')} secondary />
      </Card>
      <Card>
        <Text accessibilityRole="header" style={styles.heading}>Registered courses</Text>
        {sections.length > 0 && <Text style={styles.label}>
          {sections.length} registered · {sections.every(section => section.credits != null)
            ? `${sections.reduce((total, section) => total + section.credits, 0)} credits` : 'Credit total unavailable'}
        </Text>}
        {sections.length ? sections.map(section => <Text key={section.id} style={styles.body}>
          {section.code} · {section.title} · Section {section.section}
        </Text>) : <Text style={styles.body}>You have no registered courses.</Text>}
      </Card>
      <Card>
        <Text accessibilityRole="header" style={styles.heading}>Outstanding fees</Text>
        <Text style={styles.label}>{formatTuition(tuitionSummary(data).outstanding)}</Text>
        <Button label="Billing" onPress={() => navigation.navigate('Billing')} secondary />
      </Card>
    </>}
    <View style={styles.row}>
      <Button label="Browse courses" onPress={() => navigation.navigate('Courses')} stretch />
      <Button label="Course advisor" onPress={() => navigation.navigate('Advisor')} secondary stretch />
    </View>
  </Page>;
}
