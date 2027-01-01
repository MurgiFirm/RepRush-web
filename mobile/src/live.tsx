/**
 * The screens that work for real. Every other screen is drawn from the design until it gets here.
 */
import type { ComponentType } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { path, useGo } from './frame';
import { useTheme } from './theme';
import { Workout } from './workout';

function Session() {
  const { c } = useTheme();
  const go = useGo('session');
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <Workout onClose={() => go('leave')} onDone={() => router.replace(path('recap'))} />
    </SafeAreaView>
  );
}

export const Live: Record<string, ComponentType> = { session: Session };
