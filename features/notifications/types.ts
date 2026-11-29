export type NotificationCategory = 'security' | 'tool_completion' | 'announcement';

export type NotificationSeverity = 'info' | 'success' | 'warning' | 'critical';

export type NotificationSource = 'notification' | 'announcement';

export type NotificationEventType =
  | 'password_changed'
  | 'email_change_requested'
  | 'mfa_enrolled'
  | 'mfa_removed'
  | 'sign_out_all'
  | 'new_device_sign_in'
  | 'integration_expired'
  | 'pdf_indexed'
  | 'pdf_failed'
  | 'task_plan_completed'
  | 'discovery_run_completed'
  | 'discovery_run_failed'
  | 'community_collab_request'
  | 'community_collab_accepted'
  | 'community_mentor_request'
  | 'community_code_review'
  | 'community_event_submission'
  | 'community_badge_unlocked'
  | 'test_notification';

export interface NotificationFeedItem {
  source: NotificationSource;
  id: string;
  category: NotificationCategory;
  type: string;
  title: string;
  body: string;
  linkPath: string | null;
  severity: NotificationSeverity;
  readAt: string | null;
  archivedAt: string | null;
  createdAt: string;
}

export interface NotificationPreferencesState {
  in_app_enabled: boolean;
  tool_completion_enabled: boolean;
  announcements_enabled: boolean;
  security_enabled: true;
  emailConfigured: false;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  category: NotificationCategory;
  type: string;
  title: string;
  body: string;
  link_path: string | null;
  severity: NotificationSeverity;
  metadata: Record<string, string | number | boolean | null>;
  dedupe_key: string | null;
  read_at: string | null;
  archived_at: string | null;
  created_at: string;
}
