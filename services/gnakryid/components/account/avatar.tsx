import { UserRound } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { User } from '@/lib/auth';
import { initials } from '@/lib/device';

export function UserAvatar({ user, className = '' }: { user: User; className?: string }) {
  return (
    <Avatar className={className}>
      {user.photo_path && <AvatarImage src={`/compte/photo?v=${user.photo_path.slice(0, 8)}`} alt="" />}
      <AvatarFallback className="bg-night font-bold text-white">{user.name?.trim() ? initials(user.name) : <UserRound aria-hidden className="size-1/2" />}</AvatarFallback>
    </Avatar>
  );
}
