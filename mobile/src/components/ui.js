import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

export const colors = {
  navy: '#0f172a', teal: '#155e75', cyan: '#67e8f9', muted: '#475569',
  background: '#f1f5f9', white: '#ffffff', border: '#dbe4ee', danger: '#9f1239',
};

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 18, gap: 14, paddingBottom: 28 },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1, padding: 16, borderRadius: 16, gap: 8 },
  hero: { backgroundColor: colors.navy, borderRadius: 20, padding: 22, gap: 8 },
  title: { fontSize: 24, fontWeight: '700', color: colors.navy },
  heading: { fontSize: 18, fontWeight: '700', color: colors.navy },
  label: { fontSize: 14, fontWeight: '700', color: colors.teal },
  body: { fontSize: 15, lineHeight: 21, color: colors.muted },
  button: { minHeight: 48, paddingHorizontal: 15, paddingVertical: 12, borderRadius: 10, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.teal },
  secondary: { backgroundColor: '#e0f2fe' },
  disabled: { opacity: 0.55 },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 12, backgroundColor: colors.white, color: colors.navy },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  metric: { flexGrow: 1, flexBasis: 130, padding: 12, borderRadius: 12, backgroundColor: colors.background, gap: 4 },
  segment: { flexGrow: 1, minHeight: 48 },
});

export function Button({ label, onPress, disabled, secondary, selected, accessibilityLabel, stretch }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled: Boolean(disabled), selected }}
    disabled={disabled} onPress={onPress} style={[styles.button, secondary && styles.secondary, disabled && styles.disabled, stretch && styles.segment]}>
    <Text style={{ fontWeight: '700', color: secondary ? colors.teal : colors.white }}>{label}</Text>
  </Pressable>;
}

export function Metric({ label, value }) {
  return <View style={styles.metric}>
    <Text style={styles.body}>{label}</Text>
    <Text style={styles.heading}>{value}</Text>
  </View>;
}

export function Card({ children }) {
  return <View style={styles.card}>{children}</View>;
}

export function Message({ text, retry }) {
  return <Card>
    <Text accessibilityRole={retry ? 'alert' : undefined} style={[styles.body, retry && { color: colors.danger }]}>{text}</Text>
    {retry && <Button label="Retry" onPress={retry} secondary />}
  </Card>;
}

export const Spinner = () => <ActivityIndicator accessibilityLabel="Loading" size="large" color={colors.teal} />;

export function Page({ children, resource }) {
  return <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled"
    refreshControl={resource && <RefreshControl refreshing={resource.busy && Boolean(resource.data)} onRefresh={resource.refresh} />}>
    {resource?.error && <Message text={resource.error} retry={resource.refresh} />}
    {resource?.busy && !resource?.data && <Spinner />}
    {children}
  </ScrollView>;
}
