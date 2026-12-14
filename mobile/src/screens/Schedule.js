import { Text } from 'react-native';
import { useSession } from '../auth/SessionContext';
import SectionCard from '../components/SectionCard';
import { Message, Page, styles } from '../components/ui';
import { useEnrollment } from '../hooks/useEnrollment';
import { usePortal } from '../hooks/useResource';
import { enrolledSections } from '../utils/portal';

export default function Schedule() {
  const resource = usePortal();
  const { session } = useSession();
  const enrollment = useEnrollment(resource.refresh);
  const data = resource.data;
  const sections = data ? enrolledSections(data, session.user.id) : [];
  return <Page resource={resource}>
    {enrollment.message && <Text accessibilityLiveRegion="polite" style={styles.body}>{enrollment.message}</Text>}
    {data && !sections.length && <Message text="Your schedule has no registered courses." />}
    {data && sections.length > 0 && !data.capabilities.enrollmentDrops &&
      <Message text="Course drops require the official Northstar database setup." />}
    {sections.map(section => <SectionCard key={section.id} section={section} enrolled busy={enrollment.busy}
      faculty={data.faculty.find(person => person.id === section.facultyId)?.name}
      onDrop={data.capabilities.enrollmentDrops ? () => enrollment.confirm(section, true) : undefined} />)}
  </Page>;
}
