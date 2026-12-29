import { Redirect } from 'expo-router';

/** A new person starts where the design starts. */
export default function Index() {
  return <Redirect href={'/s/welcome' as '/'} />;
}
