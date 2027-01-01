import { useLocalSearchParams } from 'expo-router';
import { DesignScreen } from '../../design/screen';
import { Live } from '../../live';

/** Every full screen. The ones that already work are in `live`; the rest are drawn from the design. */
export default function ScreenRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const Real = Live[id];
  return Real ? <Real /> : <DesignScreen id={id} />;
}
