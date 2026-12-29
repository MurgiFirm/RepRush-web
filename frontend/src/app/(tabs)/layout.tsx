'use client';
/**
 * The frame around every tab page: the kit's `AppFrame`, with the running
 * workout docked above the tab bar. Each page brings its own top bar.
 *
 * Load-bearing: nobody logged in goes to /welcome, but only once auth has
 * finished loading. Offline, auth falls back to the saved profile, so an
 * offline start stays here.
 */
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import ActiveSessionBar from '@/components/workout/active-session-bar';
import PageBones from '@/components/layout/page-bones';
import { AppFrame } from '@/components/kit/shell';

export default function TabsLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace('/welcome');
  }, [user, loading, router]);

  if (loading) return <AppFrame><PageBones /></AppFrame>;
  if (!user) return null;

  // F-B4 puts <WorkoutDock /> here. AppFrame measures it.
  return <AppFrame dock={<ActiveSessionBar />}>{children}</AppFrame>;
}
