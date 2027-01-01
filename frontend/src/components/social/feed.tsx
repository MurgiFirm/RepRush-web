'use client';
/**
 * The face the not-yet-redrawn screens (profile reactions, the old friends
 * panels) draw beside a name. Goes when they are rewritten.
 */
import { UserAvatar } from '@/components/ui/user-avatar';

export interface PublicUser {
  id: number;
  name: string;
  username: string | null;
  avatarId: string | null;
  profileImage: string | null;
}

export function Avatar({ user, size = 40 }: { user: PublicUser; size?: number }) {
  return <UserAvatar user={user} size={size} ring={0} />;
}
