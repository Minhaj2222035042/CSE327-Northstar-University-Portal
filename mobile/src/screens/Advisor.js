import { useState } from 'react';
import { FlatList, RefreshControl, Text, TextInput, View } from 'react-native';
import { Button, Card, Message, Spinner, styles } from '../components/ui';
import { useResource } from '../hooks/useResource';

const statusLabels = {
  eligible: 'Eligible', conditional: 'Needs confirmation', ineligible: 'Ineligible',
};

export function Explanation({ course, onOpen, suggested }) {
  return <Card>
    <Text style={styles.label}>{course.code} · {statusLabels[course.status]}{course.rank ? ` · Rank ${course.rank}` : ''}</Text>
    <Text accessibilityRole="header" style={styles.heading}>{course.title}</Text>
    <Text style={styles.body}>{course.credits ?? 'Unknown'} credits</Text>
    {[...course.reasons, ...course.rejectionReasons].map(reason => <Text key={reason} style={styles.body}>{reason}</Text>)}
    {course.prerequisites.map(rule => <Text key={rule.code} style={styles.body}>{rule.code} · {rule.met ? 'Completed' : 'Missing'}</Text>)}
    {course.sections.map(section => <View key={section.id} style={{ gap: 4 }}>
      <Text style={styles.label}>Section {section.section} · {section.availableSeats} seats{suggested.has(section.id) ? ' · In suggested schedule' : ''}</Text>
      <Text style={styles.body}>{section.schedule || 'Schedule unavailable'} · {section.faculty || 'Faculty to be announced'}</Text>
      {section.reasons.map(reason => <Text key={reason} style={styles.body}>{reason}</Text>)}
      {course.status === 'eligible' && section.status === 'eligible' &&
        <Button label={`Review section ${section.section}`} secondary onPress={() => onOpen(section.id)} />}
    </View>)}
  </Card>;
}

export default function Advisor({ navigation }) {
  const [semester, setSemester] = useState('');
  const [budget, setBudget] = useState('');
  const [applied, setApplied] = useState('');
  const [invalid, setInvalid] = useState('');
  const resource = useResource(`/students/me/recommendations?${semester ? `semester=${encodeURIComponent(semester)}&` : ''}${applied ? `creditBudget=${applied}` : ''}`);
  const { data } = resource;
  const suggested = new Set(data?.suggestedSections.map(row => row.sectionId));
  function apply() {
    if (budget && !/^[1-9]\d?$/.test(budget)) {
      setInvalid('Enter a planning credit budget between 1 and 99.');
      return;
    }
    setInvalid('');
    if (applied === budget) void resource.refresh();
    else setApplied(budget);
  }
  return <FlatList style={styles.screen} contentContainerStyle={styles.content}
    refreshControl={<RefreshControl refreshing={resource.busy && Boolean(data)} onRefresh={resource.refresh} />}
    data={data?.recommendations ?? []} keyExtractor={row => row.code}
    ListHeaderComponent={<View style={{ gap: 12 }}>
      <Card>
        <Text style={styles.heading}>Plan your semester</Text>
        {(data?.terms.length ?? 0) > 1 && <View style={styles.row}>
          {data.terms.map(term => <Button key={term} label={term} selected={semester === term}
            secondary={semester !== term} onPress={() => setSemester(term)} />)}
          {semester && <Button label="All terms" secondary onPress={() => setSemester('')} />}
        </View>}
        <TextInput accessibilityLabel="Planning credit budget" placeholder="Planning credit budget (optional)"
          style={styles.input} value={budget} onChangeText={setBudget} keyboardType="number-pad" maxLength={2} />
        <Button label="Apply credit budget" onPress={apply} />
        {invalid && <Text accessibilityRole="alert" style={styles.body}>{invalid}</Text>}
        {data && <Text style={styles.body}>Suggested schedule · {data.totalRecommendedCredits} credits{data.semester ? ` · ${data.semester}` : ''}</Text>}
        {data && !data.constraints.publishedHistoryAvailable && <Text style={styles.body}>No published grades are available for advising.</Text>}
      </Card>
      {resource.busy && !data && <Spinner />}
      {resource.error && <Message text={resource.error} retry={resource.refresh} />}
    </View>}
    ListEmptyComponent={data && <Message text="No courses are available for advising." />}
    renderItem={({ item }) => <Explanation course={item} suggested={suggested}
      onOpen={id => navigation.navigate('SectionDetails', { id })} />}
  />;
}
