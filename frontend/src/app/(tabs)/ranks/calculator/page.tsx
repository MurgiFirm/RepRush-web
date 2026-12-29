'use client';
/**
 * Rank a lift. The calculator itself is still the old panel.
 *
 * shortcut: F-D5 replaces this page with the new calculator and its result.
 */
import { BackBar, Screen } from '@/components/kit';
import { CalculatorPanel } from '../calculator';

export default function CalculatorPage() {
  return (
    <Screen title="Rank a lift" top={<BackBar title="Rank a lift" parent="/ranks" />}>
      <CalculatorPanel onSaved={() => {}} />
    </Screen>
  );
}
