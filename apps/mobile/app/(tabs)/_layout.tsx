import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import { useClientOnlyValue } from '@/components/useClientOnlyValue';
import { colors } from '@/lib/theme';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

const TABS: { name: string; title: string; icon: SymbolName }[] = [
  { name: 'index', title: 'Write', icon: { ios: 'pencil.and.scribble', android: 'edit_note', web: 'edit_note' } },
  { name: 'create', title: 'Create', icon: { ios: 'waveform', android: 'graphic_eq', web: 'graphic_eq' } },
  { name: 'library', title: 'Library', icon: { ios: 'music.note.list', android: 'library_music', web: 'library_music' } },
  { name: 'albums', title: 'Albums', icon: { ios: 'square.stack', android: 'album', web: 'album' } },
  { name: 'account', title: 'Account', icon: { ios: 'person.crop.circle', android: 'account_circle', web: 'account_circle' } },
];

export default function TabLayout() {
  const headerShown = useClientOnlyValue(false, true);
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.panel, borderTopColor: colors.line },
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShown,
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color }) => <SymbolView name={t.icon} tintColor={color} size={26} />,
          }}
        />
      ))}
    </Tabs>
  );
}
