import { Room } from '../components/Room';
import { Text } from 'react-native';
import { Button, Card, styles } from './ui';
import { seats } from '../services/academics';

export default function SectionCard({ section, faculty, enrolled, onOpen, onDrop, busy }) {
  return <Card>
    <Text style={styles.label}>{section.code} · Section {section.section}</Text>
    <Text accessibilityRole="header" style={styles.heading}>{section.title}</Text>
    <Text style={styles.body}>{section.credits ?? 'Unknown'} credits · {faculty || 'Faculty to be announced'}</Text>
    <Text style={styles.body}>{section.schedule || 'Schedule to be announced'}</Text>
    <Room section={section} />
    {section.semester && <Text style={styles.body}>{section.semester}</Text>}
    <Text style={styles.body}>{enrolled ? 'Registered' : `${seats(section)} seats available`}</Text>
    {!enrolled && section.academicLocked && <Text style={styles.body}>Registration closed</Text>}
    {onOpen && <Button label="Section details" accessibilityLabel={`Details for ${section.code} section ${section.section}`} onPress={onOpen} secondary />}
    {onDrop && <Button label="Drop course" accessibilityLabel={`Drop ${section.code}`} onPress={onDrop} disabled={busy} secondary />}
  </Card>;
}
