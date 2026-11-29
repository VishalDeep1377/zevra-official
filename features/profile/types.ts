import type { PillarKey } from '@/lib/pillars/registry';

export type AvailabilityStatus =
  | 'open_hackathon'
  | 'building'
  | 'open_internships'
  | 'mentoring'
  | 'unavailable';

export type ProfileVisibility = 'public' | 'club_only' | 'private';

export interface SocialLinks {
  github?: string;
  linkedin?: string;
  x?: string;
  website?: string;
}

export interface PublicBuilderProfile {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string | null;
  member_number: number | null;
  role: 'member' | 'mentor' | 'admin';
  department: string | null;
  graduation_year: number | null;
  availability_status: AvailabilityStatus;
  social_links: SocialLinks;
  profile_visibility: ProfileVisibility;
  created_at: string;
}

export interface BuilderProfile extends PublicBuilderProfile {
  email: string;
}

export interface HeatmapCell {
  date: string; // YYYY-MM-DD in local timezone
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  pillars: PillarKey[];
}

export interface MonthLabel {
  label: string;
  weekIndex: number;
}

export interface PillarBreakdownItem {
  key: PillarKey;
  number: string;
  name: string;
  count: number;
  percent: number;
}

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  totalContributions: number;
  activeDays: number;
  weeks: HeatmapCell[][]; // 53 week columns x 7 day rows (Sun=0..Sat=6)
  monthLabels: MonthLabel[];
  pillarBreakdown: PillarBreakdownItem[];
}

// ── Verified Skill Badges from Arena ─────────────────────────────────────────

export interface VerifiedBadge {
  id: string;
  user_id: string;
  slug: string;
  name: string;
  description: string | null;
  event_id: string | null;
  submission_id: string | null;
  minted_at: string;
  event_title?: string | null;
}
