import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { useSession } from '../auth/SessionContext';
import { useResource } from '../hooks/useResource';
import { Button, Card, styles } from '../components/ui';

export default function AcademicAdvisor() {
  const { api } = useSession();
  const { data, error } = useResource('/student/ai/analysis');
  const [goal, setGoal] = useState('');
  const [credits, setCredits] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState([]);
  const [result, setResult] = useState('');
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState('');

  async function send(path, body = {}) {
    setPending(true);
    setFailure('');
    try {
      const response = await api('/student/ai/' + path, { method: 'POST', body });
      if (path === 'target-cgpa') setResult(response.message);
      else {
        setAnswer(old => [{ ...response, question: body.message }, ...old.slice(0, 3)]);
        if (body.message) setQuestion('');
      }
    } catch (err) {
      setFailure(err.message);
    } finally {
      setPending(false);
    }
  }

  return <Card>
    <Text accessibilityRole="header" style={styles.heading}>AI Academic Advisor</Text>
    <Text style={styles.body}>Current CGPA {data?.cgpa ?? '—'} · Previous semester GPA {data?.previousGpa ?? '—'}</Text>
    <Text style={styles.body}>Trend · {data?.trend ?? '—'}</Text>
    <Text style={styles.body}>{error || (data?.summary && 'Local suggestion · ' + data.summary)}</Text>
    <TextInput style={styles.input} accessibilityLabel="Target CGPA" placeholder="Target CGPA" keyboardType="decimal-pad"
      value={goal} onChangeText={value => { setGoal(value); setResult(''); }} />
    <TextInput style={styles.input} accessibilityLabel="Next semester credits" placeholder="Next semester credits" keyboardType="number-pad"
      value={credits} onChangeText={value => { setCredits(value); setResult(''); }} />
    <Button label="Calculate GPA" disabled={pending || !goal.trim() || !credits.trim()}
      onPress={() => send('target-cgpa', { target: Number(goal), credits: Number(credits) })} />
    {!!result && <Text style={styles.body}>{result}</Text>}
    <Button label="Generate AI Suggestions" disabled={pending} onPress={() => send('suggestions')} />
    <Button label="Generate Study Plan" disabled={pending} onPress={() => send('study-plan')} />
    <Text style={styles.body}>Your question stays in the portal. Gemini receives a generic study topic.</Text>
    <TextInput style={styles.input} accessibilityLabel="Study question" placeholder="Ask about exams, coding or study habits"
      maxLength={500} value={question} onChangeText={setQuestion} />
    <Button label="Ask AI" disabled={pending || !question.trim()} onPress={() => send('chat', { message: question })} />
    {!!(pending || failure) && <Text>{pending ? 'Preparing your answer…' : failure}</Text>}
    {answer.map((item, index) => <View key={index}>
      {!!item.question && <Text style={styles.label}>{item.question}</Text>}
      <Text style={styles.label}>Local · Rule-based advice</Text>
      {item.local?.map(line => <Text style={styles.body} key={line}>{line}</Text>)}
      <Text style={styles.body}>{item.ai ? 'Gemini · AI study strategy\n' + item.ai : 'Gemini unavailable. Showing local advice only.'}</Text>
    </View>)}
  </Card>;
}
