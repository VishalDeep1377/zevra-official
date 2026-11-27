export interface DashboardProfile {
  id: string;
  email: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  role: 'member' | 'mentor' | 'admin';
  plan_tier: 'free' | 'pro' | 'enterprise';
  onboarding_completed: boolean;
}

export interface DashboardWorkspace {
  id: string;
  name: string;
  slug: string;
  is_default: boolean;
}
