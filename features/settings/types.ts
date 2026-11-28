export type SettingsTab = 'profile' | 'integrations' | 'privacy' | 'notifications';

export type LoginActivityEventType =
  | 'sign_in'
  | 'session_refresh'
  | 'password_changed'
  | 'email_change_requested'
  | 'mfa_enrolled'
  | 'mfa_removed'
  | 'sign_out_all';

export interface LoginActivityItem {
  id: string;
  event_type: LoginActivityEventType;
  auth_method: string | null;
  user_agent_summary: string | null;
  ip_masked: string | null;
  created_at: string;
}

export interface CurrentSessionSummary {
  browserOs: string;
  authMethod: string;
  hasPasswordIdentity: boolean;
  expiresAt: string | null;
  lastSignInAt: string | null;
  mfaEnabled: boolean;
  currentAal: 'aal1' | 'aal2' | null;
  nextAal: 'aal1' | 'aal2' | null;
}

export type OAuthProviderId = 'github' | 'google_drive' | 'notion' | 'canva';

export interface ConnectedAppView {
  provider: OAuthProviderId;
  name: string;
  description: string;
  configured: boolean;
  status: 'connected' | 'expired' | 'revoked' | 'not_connected';
  providerAccountLabel: string | null;
  scopes: string[];
  scopeLabels: string[];
  lastSyncedAt: string | null;
  connectedAt: string | null;
}

export interface PrivacySettingsData {
  save_chat_history: boolean;
  allow_ai_memory: boolean;
  updated_at: string | null;
}

export interface UploadedFileSummary {
  id: string;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  page_count: number;
  created_at: string;
}
