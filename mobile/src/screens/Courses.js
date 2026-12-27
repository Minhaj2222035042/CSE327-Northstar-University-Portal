import { useState } from 'react';
import { FlatList, RefreshControl, Text, TextInput, View } from 'react-native';
import { useSession } from '../auth/SessionContext';
import { Button, Card, Message, Page, Spinner, styles } from '../components/ui';
import SectionCard from '../components/SectionCard';
import { useEnrollment } from '../hooks/useEnrollment';
import { usePortal } from '../hooks/useResource';
import { enrolledSections, seats } from '../services/academics';

export function Catalog({ navigation }) {
  const resource = usePortal();
  const { session } = useSession();
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [credits, setCredits] = useState('');
  const [section, setSection] = useState('');
  const [openOnly, setOpenOnly] = useState(false);
  const [filters, setFilters] = useState(false);
  const data = resource.data;
  const faculty = new Map(data?.faculty.map(row => [row.id, row]));
  const enrolled = new Set(data ? enrolledSections(data, session.user.id).map(row => row.code) : []);
  const catalog = new Map();
  for (const row of data?.sections || []) {
    if (!row.active || !row.courseActive) continue;
    if (section.trim() && String(row.section).toLowerCase() !== section.trim().toLowerCase()) continue;
    if (department.trim() && !faculty.get(row.facultyId)?.department?.toLowerCase().includes(department.trim().toLowerCase())) continue;
    if (openOnly && (!seats(row) || row.academicLocked)) continue;
    catalog.set(row.code, (catalog.get(row.code) || 0) + 1);
  }
  const text = search.trim().toLowerCase();
  const rows = (data?.courses || []).filter(course => catalog.has(course.code) &&
    `${course.code} ${course.title}`.toLowerCase().includes(text) &&
    (!credits.trim() || course.credits === Number(credits)));

  return <FlatList style={styles.screen} contentContainerStyle={styles.content} data={rows}
    keyExtractor={item => item.code} keyboardShouldPersistTaps="handled"
    refreshControl={<RefreshControl refreshing={resource.busy && Boolean(data)} onRefresh={resource.refresh} />}
    ListHeaderComponent={<View style={{ gap: 12 }}>
      <TextInput accessibilityLabel="Search course code or title" placeholder="Search code or title" style={styles.input} value={search} onChangeText={setSearch} />
      <Button label={filters ? 'Hide filters' : 'Show filters'} secondary onPress={() => setFilters(!filters)} />
      {filters && <Card>
        <TextInput accessibilityLabel="Teaching department" placeholder="Teaching department" style={styles.input} value={department} onChangeText={setDepartment} />
        <TextInput accessibilityLabel="Credits" placeholder="Credits" keyboardType="decimal-pad" style={styles.input} value={credits} onChangeText={setCredits} />
        <TextInput accessibilityLabel="Section number" placeholder="Section number" style={styles.input} value={section} onChangeText={setSection} />
        <Button label={openOnly ? 'Open seats only ✓' : 'Open seats only'} secondary={!openOnly} selected={openOnly} onPress={() => setOpenOnly(!openOnly)} />
      </Card>}
      {resource.error && <Message text={resource.error} retry={resource.refresh} />}
      {resource.busy && !data && <Spinner />}
    </View>}
    ListEmptyComponent={data && <Message text="No courses match your search and filters." />}
    renderItem={({ item }) => <Card>
      <Text style={styles.label}>{item.code}{enrolled.has(item.code) ? ' · Registered' : ''}</Text>
      <Text accessibilityRole="header" style={styles.heading}>{item.title}</Text>
      <Text style={styles.body}>{item.credits ?? 'Unknown'} credits · {catalog.get(item.code)} matching section(s)</Text>
      <Button label="Course details" accessibilityLabel={`Details for ${item.code}`} onPress={() => navigation.navigate('CourseDetails', { code: item.code })} secondary />
    </Card>}
  />;
}

export function CourseDetails({ navigation, route }) {
  const resource = usePortal();
  const { session } = useSession();
  const data = resource.data;
  const { code } = route.params;
  const course = data?.courses.find(row => row.code === code);
  const sections = data?.sections.filter(row => row.code === code && row.active && row.courseActive) || [];
  const rules = data?.advisorRules.filter(row => row.code === code) || [];
  const enrolled = new Set(data ? enrolledSections(data, session.user.id).map(row => row.id) : []);
  return <Page resource={resource}>
    {data && !course && <Message text="This course is no longer available." />}
    {course && <>
      <Card>
        <Text style={styles.label}>{code} · {course.credits ?? 'Unknown'} credits</Text>
        <Text accessibilityRole="header" style={styles.heading}>{course.title}</Text>
        <Text style={styles.label}>Prerequisites</Text>
        {rules.length ? rules.map(rule => <Text key={rule.prerequisite} style={styles.body}>
          {rule.prerequisite}{rule.reason ? ` · ${rule.reason}` : ''}
        </Text>) : <Text style={styles.body}>Prerequisite information is unavailable.</Text>}
      </Card>
      {!sections.length && <Message text="No active sections are listed for this course." />}
      {sections.map(row => <SectionCard key={row.id} section={row}
        faculty={data.faculty.find(person => person.id === row.facultyId)?.name} enrolled={enrolled.has(row.id)}
        onOpen={() => navigation.navigate('SectionDetails', { id: row.id })} />)}
    </>}
  </Page>;
}

export function SectionDetails({ route }) {
  const resource = usePortal();
  const { session } = useSession();
  const data = resource.data;
  const section = data?.sections.find(row => row.id === route.params.id);
  const enrollment = useEnrollment(resource.refresh);
  const registered = data ? enrolledSections(data, session.user.id).find(row => row.code === section?.code) : null;
  const faculty = data?.faculty.find(person => person.id === section?.facultyId);
  return <Page resource={resource}>
    {data && !section && <Message text="This section is no longer available." />}
    {section && <>
      <SectionCard section={section} faculty={faculty?.name} enrolled={registered?.id === section.id} />
      {faculty?.department && <Text style={styles.body}>{faculty.department}{faculty.designation ? ` · ${faculty.designation}` : ''}</Text>}
      {enrollment.message && <Text accessibilityLiveRegion="polite" style={styles.body}>{enrollment.message}</Text>}
      {registered && registered.id !== section.id && <Message text={`You are already registered in section ${registered.section}.`} />}
      {!registered && section.active && section.courseActive && <Button label={enrollment.busy ? 'Registering…' : 'Register for section'}
        disabled={enrollment.busy || section.academicLocked || !seats(section)}
        onPress={() => enrollment.confirm(section)} />}
    </>}
  </Page>;
}
