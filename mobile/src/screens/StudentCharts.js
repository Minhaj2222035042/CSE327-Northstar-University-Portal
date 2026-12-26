import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card, styles } from '../components/ui';
import { useResource } from '../hooks/useResource';

const blue = '#7CB5EC', gray = '#404040', green = '#90EE90';
const fmt = value => value == null ? '—' : value.toFixed(2);
const y = value => 32 + (4 - value) * 48;
const center = { textAlign: 'center', fontSize: 12, color: '#192d40' };

function Trend({ row, next, width }) {
  const near = Math.abs(row.gpa - row.cgpa) < 0.45;
  return ['cgpa', 'gpa'].map((key, i) => {
    const top = y(row[key]);
    const dy = next ? y(next[key]) - top : 0;
    const length = Math.hypot(width, dy);
    const backgroundColor = i ? gray : blue;
    return <View key={key} pointerEvents="none" style={{ position: 'absolute', width, top }}>
      {next && <View style={{ position: 'absolute', backgroundColor, height: 2,
        left: width - length / 2, top: dy / 2 - 1, width: length,
        transform: [{ rotate: Math.atan2(dy, width) + 'rad' }] }} />}
      <View style={{ backgroundColor, width: i ? 8 : 12, height: i ? 8 : 12,
        alignSelf: 'center', top: i ? -4 : -6, borderRadius: i ? 0 : 6,
        transform: [{ rotate: i ? '45deg' : '0deg' }] }} />
      <Text style={[center, { position: 'absolute', top: -24, fontWeight: '700',
        left: width / 2 - 19 + (near ? (i ? 20 : -20) : 0), width: 38,
        color: i ? gray : '#24659d' }]}>{fmt(row[key])}</Text>
    </View>;
  });
}

function Bar({ row }) {
  const sum = row.present + row.absent + (row.remaining ?? 0);
  return <View style={{ width: 58, top: 32, height: 192, alignSelf: 'center' }}>
    {[[row.remaining, blue], [row.absent, gray], [row.present, green]].map(([n, color]) =>
      n > 0 && <View key={color} style={{ backgroundColor: color, height: 192 * n / sum, justifyContent: 'center' }}>
        <Text style={[center, { color: color === gray ? 'white' : gray, fontWeight: '700', includeFontPadding: false }]}>{n}</Text>
      </View>)}
  </View>;
}

function Summary({ bars }) {
  const { data, error, refresh } = useResource(bars ? '/student/attendance-summary' : '/student/result-summary', 'rows');
  const [available, setAvailable] = useState(0);
  const [selected, setSelected] = useState(null);
  useFocusEffect(useCallback(() => {
    const timer = setInterval(refresh, 30000);
    return () => clearInterval(timer);
  }, [refresh]));
  const rows = data || [];
  const width = Math.max(116, (available - 42) / Math.max(rows.length, 1));
  const active = rows.find(row => (row.id ?? row.semester) === selected);
  const legend = bars ? [['Remaining', blue], ['Absent', gray], ['Present', green]] : [['● CGPA', blue], ['◆ GPA', gray]];
  return <Card>
    <Text accessibilityRole="header" style={[styles.heading, { color: '#087650' }]}>
      {bars ? 'Attendance Summary' : 'Result Summary'}
    </Text>
    {bars && rows.length > 0 && <Text style={styles.label}>{rows[0].semester}</Text>}
    {error ? <Text>{error}</Text> : !rows.length ? <Text style={styles.body}>
      {!data ? 'Loading…' : bars ? 'No current semester courses.' : 'No finalized semester results.'}
    </Text> : <>
      <View onLayout={e => setAvailable(e.nativeEvent.layout.width)} style={{ flexDirection: 'row' }}>
        <View style={{ width: 42 }}>
          {[4,3,2,1,0].map(n => <Text key={n} style={[center, { position: 'absolute', top: y(n)-8 }]}>
            {bars ? n*25 + '%' : fmt(n)}
          </Text>)}
        </View>
        <ScrollView horizontal nestedScrollEnabled>
          <View style={{ flexDirection: 'row', height: 267 }}>
            {[0,1,2,3,4].map(n => <View key={n} style={{ position: 'absolute', top: y(n), width: width * rows.length,
              height: 1, backgroundColor: '#e2e8f0' }} />)}
            {rows.map((row, i) => {
              const key = row.id ?? row.semester;
              return <Pressable key={key} style={{ width }} onPress={() => setSelected(key === selected ? null : key)}>
                {bars ? <Bar row={row} /> : <Trend row={row} next={rows[i+1]} width={width} />}
                <Text style={[center, { position: 'absolute', top: 235, width }]}>
                  {bars ? row.code + ' (' + row.section + ')' : row.semester}
                </Text>
              </Pressable>;
            })}
          </View>
        </ScrollView>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 12 }}>
        {legend.map(([name, color]) => <Text style={center} key={name}>
          <Text style={{ color }}>{bars ? '■' : name[0]}</Text> {bars ? name : name.slice(2)}
        </Text>)}
      </View>
      {active && <Text style={[styles.body, { padding: 10, backgroundColor: '#eff6ff', borderRadius: 8 }]}>
        {bars ? `${active.code} (${active.section}) · ${active.title}\n${active.faculty || 'Faculty unassigned'}\nPlanned ${active.planned ?? 'unknown'} · Present (incl. late) ${active.present} · Absent ${active.absent}\nRemaining ${active.remaining ?? 'unknown'} · Unmarked ${active.unmarked}\nAttendance ${active.percentage == null ? '—' : fmt(active.percentage) + '%'}`
          : `${active.semester}\nCGPA ${fmt(active.cgpa)} · GPA ${fmt(active.gpa)}\nEarned credits ${active.earned} · Cumulative ${active.cumulativeEarned}\nChange in CGPA ${fmt(active.cgpaChange)} · GPA ${fmt(active.gpaChange)}`}
      </Text>}
    </>}
  </Card>;
}

export default function StudentCharts() {
  return <><Summary bars /><Summary /></>;
}
