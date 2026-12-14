import { useState } from 'react';
import { Image, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '../auth/SessionContext';
import { validateCredentials } from '../auth/validation';
import { Button, Card, colors, Message, Page, Spinner, styles } from '../components/ui';

export default function Login() {
  const { signIn, status, message, restore } = useSession();
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit() {
    if (busy) return;
    const invalid = validateCredentials(id, password);
    setError(invalid);
    if (invalid) return;
    setBusy(true);
    try {
      await signIn(id, password);
      setPassword('');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <SafeAreaView style={styles.screen}>
    <Page>
      <View style={styles.hero}>
        <Image accessible={false} source={require('../../assets/icon.png')} style={{ width: 64, height: 64 }} />
        <Text style={[styles.label, { color: colors.cyan }]}>NORTHSTAR</Text>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.white }]}>University Portal</Text>
      </View>
      {status === 'restoring' && <Spinner />}
      {status === 'retry' && <Message text={message} retry={restore} />}
      {status === 'ready' && <Card>
        <Text accessibilityRole="header" style={styles.heading}>Student sign in</Text>
        <Text style={styles.label}>Student ID</Text>
        <TextInput accessibilityLabel="Student ID" style={styles.input} value={id} onChangeText={setId} editable={!busy}
          autoCapitalize="none" autoComplete="username" maxLength={20} />
        <Text style={styles.label}>Password</Text>
        <TextInput accessibilityLabel="Password" style={styles.input} value={password} onChangeText={setPassword} editable={!busy}
          secureTextEntry={!visible} autoComplete="current-password" maxLength={256} onSubmitEditing={submit} />
        <Button label={visible ? 'Hide password' : 'Show password'} secondary onPress={() => setVisible(!visible)} />
        {(error || message) && <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error || message}</Text>}
        <Button label={busy ? 'Signing in…' : 'Sign in'} disabled={busy} onPress={submit} />
      </Card>}
    </Page>
  </SafeAreaView>;
}
