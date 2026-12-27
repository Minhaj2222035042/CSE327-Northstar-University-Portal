import { Room } from '../components/Room';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSession } from '../auth/SessionContext';
import SectionCard from '../components/SectionCard';
import { Button, Card, Message, Page, styles } from '../components/ui';
import { useEnrollment } from '../hooks/useEnrollment';
import { usePortal } from '../hooks/useResource';
import { enrolledSections } from '../services/academics';
import { campusWeekday, formatMeetingTime, weeklyTimetable } from '../services/schedule';

export default function Schedule() {
  const resource = usePortal();
  const { session } = useSession();
  const enrollment = useEnrollment(resource.refresh);
  const [mode, setMode] = useState('Weekly');
  const [day, setDay] = useState(campusWeekday);
  const data = resource.data;
  const sections = data ? enrolledSections(data, session.user.id) : [];
  const { days, unscheduled } = weeklyTimetable(sections);
  const faculty = new Map(data?.faculty.map(person => [person.id, person.name]));
  const visibleDays = mode === 'Daily' ? days.filter(row => row.id === day) : days.filter(row => row.meetings.length);
  return <Page resource={resource}>
    {enrollment.message && <Text accessibilityLiveRegion="polite" style={styles.body}>{enrollment.message}</Text>}
    {data && !sections.length && <Message text="Your schedule has no registered courses." />}
    {sections.length > 0 && <>
      <View style={styles.row}>
        {['Weekly', 'Daily', 'Registered'].map(label => <Button key={label} label={label}
          selected={mode === label} secondary={mode !== label} onPress={() => setMode(label)} stretch />)}
      </View>
      {mode === 'Registered' ? <>
        {!data.capabilities.enrollmentDrops && <Message text="Course drops require the official Northstar database setup." />}
        {sections.map(section => <SectionCard key={section.id} section={section} enrolled busy={enrollment.busy}
          faculty={faculty.get(section.facultyId)}
          onDrop={data.capabilities.enrollmentDrops ? () => enrollment.confirm(section, true) : undefined} />)}
      </> : <>
        {mode === 'Daily' && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {days.map(row => <Button key={row.id} label={row.label.slice(0, 3)} accessibilityLabel={row.label}
            selected={day === row.id} secondary={day !== row.id} onPress={() => setDay(row.id)} />)}
        </ScrollView>}
        {!visibleDays.some(row => row.meetings.length) &&
          <Message text={mode === 'Daily' ? `No class times listed for ${visibleDays[0]?.label ?? 'this day'}.` : 'No weekly class times are available.'} />}
        {visibleDays.filter(row => row.meetings.length).map(row => <View key={row.id} style={{ gap: 8 }}>
          <Text accessibilityRole="header" style={styles.heading}>{row.label}</Text>
          {row.meetings.map((meeting, index) => {
            const section = meeting.section;
            return <Card key={`${section.id}-${meeting.start}-${index}`}>
              <Text style={styles.label}>{formatMeetingTime(meeting)}</Text>
              <Text style={styles.heading}>{section.code} · {section.title}</Text>
              <Text style={styles.body}>Section {section.section}</Text>
              <Text style={styles.body}>{faculty.get(section.facultyId) || 'Faculty to be announced'}</Text>
              <Room section={section} />
              {section.semester && <Text style={styles.body}>{section.semester}</Text>}
            </Card>;
          })}
        </View>)}
        {unscheduled.length > 0 && <Card>
          <Text accessibilityRole="header" style={styles.heading}>Class times to confirm</Text>
          {unscheduled.map(section => <View key={section.id}><Text style={styles.body}>
            {section.code} · Section {section.section} · {section.schedule || 'Schedule to be announced'}
          </Text><Room section={section} /></View>)}
        </Card>}
      </>}
    </>}
  </Page>;
}
