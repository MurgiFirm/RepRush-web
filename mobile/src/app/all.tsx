/**
 * Every screen by flow, for trying the app. Not part of the product.
 */
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { all, path } from '../frame';
import { useTheme } from '../theme';
import { BackBar, Btn, Card, ListRow, T } from '../ui';

export default function All() {
  const { c, light, toggle } = useTheme();
  const flows = [...new Set(Object.values(all).map((s) => s.flow))];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <BackBar title="All screens" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
        <Btn label={light ? 'Dark theme' : 'Light theme'} kind="line" onPress={toggle} />
        {flows.map((flow) => (
          <View key={flow} style={{ gap: 8 }}>
            <T v="d3">{flow}</T>
            <Card gap={0}>
              {Object.entries(all).filter(([, s]) => s.flow === flow).map(([id, s]) => (
                <ListRow key={id} title={s.name} onPress={() => router.replace(path(id))} />
              ))}
            </Card>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
