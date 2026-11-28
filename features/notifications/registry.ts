import { isValidInternalLinkPath } from './schemas';
import type {
  NotificationCategory,
  NotificationEventType,
  NotificationSeverity,
} from './types';

export type NotificationDataValue = string | number | boolean | null | undefined;
export type NotificationData = Record<string, NotificationDataValue>;

interface EventTemplateResult {
  title: string;
  body: string;
  linkPath: string | null;
  metadata: Record<string, string | number | boolean | null>;
}

export interface NotificationEventDefinition {
  category: NotificationCategory;
  severity: NotificationSeverity;
  locked: boolean;
  allowedMetadataKeys: readonly string[];
  build: (data: NotificationData) => EventTemplateResult;
}

export function sanitizeText(value: unknown, maxLength: number): string {
  const raw = typeof value === 'string' ? value : value == null ? '' : String(value);
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, Math.max(1, maxLength - 1)).trimEnd()}…`;
}

function pickMetadata(
  data: NotificationData,
  allowedKeys: readonly string[]
): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  for (const key of allowedKeys) {
    const val = data[key];
    if (val === undefined) continue;
    if (typeof val === 'string') {
      out[key] = sanitizeText(val, 120);
    } else if (typeof val === 'number' || typeof val === 'boolean' || val === null) {
      out[key] = val;
    }
  }
  return out;
}

function finalizeTemplate(
  raw: Omit<EventTemplateResult, 'metadata'>,
  data: NotificationData,
  allowedKeys: readonly string[]
): EventTemplateResult {
  const title = sanitizeText(raw.title, 120);
  const body = sanitizeText(raw.body, 1000);
  const linkPath =
    raw.linkPath && isValidInternalLinkPath(raw.linkPath) ? raw.linkPath : null;
  return {
    title,
    body,
    linkPath,
    metadata: pickMetadata(data, allowedKeys),
  };
}

export const NOTIFICATION_REGISTRY: Record<NotificationEventType, NotificationEventDefinition> = {
  password_changed: {
    category: 'security',
    severity: 'warning',
    locked: true,
    allowedMetadataKeys: ['authMethod'],
    build: (data) =>
      finalizeTemplate(
        {
          title: 'Password updated',
          body: 'Your ZEVRA account password was changed. If this was not you, sign out all devices immediately.',
          linkPath: '/dashboard/settings?tab=profile',
        },
        data,
        ['authMethod']
      ),
  },
  email_change_requested: {
    category: 'security',
    severity: 'warning',
    locked: true,
    allowedMetadataKeys: ['authMethod'],
    build: (data) =>
      finalizeTemplate(
        {
          title: 'Email change requested',
          body: 'A confirmation link was sent to update your account email address. Review your security settings if unexpected.',
          linkPath: '/dashboard/settings?tab=profile',
        },
        data,
        ['authMethod']
      ),
  },
  mfa_enrolled: {
    category: 'security',
    severity: 'success',
    locked: true,
    allowedMetadataKeys: ['authMethod'],
    build: (data) =>
      finalizeTemplate(
        {
          title: 'Two-factor authentication enabled',
          body: 'An authenticator app (TOTP) was added to your ZEVRA account.',
          linkPath: '/dashboard/settings?tab=profile',
        },
        data,
        ['authMethod']
      ),
  },
  mfa_removed: {
    category: 'security',
    severity: 'critical',
    locked: true,
    allowedMetadataKeys: ['authMethod'],
    build: (data) =>
      finalizeTemplate(
        {
          title: 'Two-factor authentication removed',
          body: 'TOTP two-factor authentication was disabled on your account. Re-enable 2FA if you did not make this change.',
          linkPath: '/dashboard/settings?tab=profile',
        },
        data,
        ['authMethod']
      ),
  },
  sign_out_all: {
    category: 'security',
    severity: 'warning',
    locked: true,
    allowedMetadataKeys: ['authMethod'],
    build: (data) =>
      finalizeTemplate(
        {
          title: 'Signed out of all devices',
          body: 'All active ZEVRA sessions were revoked from your security settings.',
          linkPath: '/dashboard/settings?tab=profile',
        },
        data,
        ['authMethod']
      ),
  },
  new_device_sign_in: {
    category: 'security',
    severity: 'warning',
    locked: true,
    allowedMetadataKeys: ['browserOs', 'authMethod'],
    build: (data) => {
      const device = sanitizeText(data.browserOs || 'a new browser or device', 60);
      return finalizeTemplate(
        {
          title: 'New sign-in detected',
          body: `Your ZEVRA account signed in from ${device}. Review recent login activity if this was not you.`,
          linkPath: '/dashboard/settings?tab=profile',
        },
        data,
        ['browserOs', 'authMethod']
      );
    },
  },
  integration_expired: {
    category: 'security',
    severity: 'warning',
    locked: true,
    allowedMetadataKeys: ['provider'],
    build: (data) => {
      const provider = sanitizeText(data.provider || 'Connected app', 40);
      return finalizeTemplate(
        {
          title: `${provider} connection expired`,
          body: `Your ${provider} OAuth token expired or was revoked. Reconnect it in Connected Apps to resume syncing.`,
          linkPath: '/dashboard/settings?tab=integrations',
        },
        data,
        ['provider']
      );
    },
  },
  pdf_indexed: {
    category: 'tool_completion',
    severity: 'success',
    locked: false,
    allowedMetadataKeys: ['documentId', 'fileName', 'pageCount'],
    build: (data) => {
      const fileName = sanitizeText(data.fileName || 'Your PDF', 64);
      return finalizeTemplate(
        {
          title: 'PDF ready in Intelligence',
          body: `${fileName} finished indexing and is ready for RAG queries.`,
          linkPath: '/dashboard/intelligence',
        },
        data,
        ['documentId', 'fileName', 'pageCount']
      );
    },
  },
  pdf_failed: {
    category: 'tool_completion',
    severity: 'warning',
    locked: false,
    allowedMetadataKeys: ['documentId', 'fileName'],
    build: (data) => {
      const fileName = sanitizeText(data.fileName || 'Your PDF', 64);
      return finalizeTemplate(
        {
          title: 'PDF indexing failed',
          body: `${fileName} could not be indexed into ZEVRA Intelligence. Please try uploading it again.`,
          linkPath: '/dashboard/intelligence',
        },
        data,
        ['documentId', 'fileName']
      );
    },
  },
  task_plan_completed: {
    category: 'tool_completion',
    severity: 'success',
    locked: false,
    allowedMetadataKeys: ['planId', 'goal'],
    build: (data) => {
      const goal = sanitizeText(data.goal || 'Project task plan', 70);
      return finalizeTemplate(
        {
          title: 'Task plan completed',
          body: `All steps are marked done for: ${goal}.`,
          linkPath: '/dashboard/intelligence',
        },
        data,
        ['planId', 'goal']
      );
    },
  },
  discovery_run_completed: {
    category: 'tool_completion',
    severity: 'success',
    locked: false,
    allowedMetadataKeys: ['runId', 'query'],
    build: (data) => {
      const query = sanitizeText(data.query || 'Discovery search', 70);
      return finalizeTemplate(
        {
          title: 'Discovery run finished',
          body: `Your 7-agent discovery pipeline finished for "${query}".`,
          linkPath: '/dashboard/discovery',
        },
        data,
        ['runId', 'query']
      );
    },
  },
  discovery_run_failed: {
    category: 'tool_completion',
    severity: 'warning',
    locked: false,
    allowedMetadataKeys: ['query'],
    build: (data) => {
      const query = sanitizeText(data.query || 'Discovery search', 70);
      return finalizeTemplate(
        {
          title: 'Discovery run failed',
          body: `The 7-agent discovery pipeline failed for "${query}". Please retry.`,
          linkPath: '/dashboard/discovery',
        },
        data,
        ['query']
      );
    },
  },
  test_notification: {
    category: 'tool_completion',
    severity: 'info',
    locked: false,
    allowedMetadataKeys: ['origin'],
    build: (data) =>
      finalizeTemplate(
        {
          title: 'Test notification',
          body: 'In-app notifications are active for your ZEVRA workspace. Email alerts are not available yet.',
          linkPath: '/dashboard/notifications',
        },
        data,
        ['origin']
      ),
  },
};
