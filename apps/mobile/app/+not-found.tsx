import { Link, Stack } from 'expo-router';
import { Text, View } from 'react-native';
import { colors } from '@/lib/theme';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: colors.bg }}>
        <Text style={{ color: colors.text, fontSize: 20, fontWeight: 'bold' }}>This screen doesn&apos;t exist.</Text>
        <Link href="/" style={{ marginTop: 15, paddingVertical: 15 }}>
          <Text style={{ color: colors.accent2 }}>Go to Write</Text>
        </Link>
      </View>
    </>
  );
}
