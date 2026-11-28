import type { NotificationRecord } from './types';

export type DeliveryChannel = 'in_app' | 'email';

export interface ChannelAdapter {
  channel: DeliveryChannel;
  enabled: boolean;
  deliver: (notification: NotificationRecord) => Promise<void>;
}

const inAppAdapter: ChannelAdapter = {
  channel: 'in_app',
  enabled: true,
  async deliver() {
    // In-app persistence is completed in notify.ts before adapter dispatch;
    // Supabase Realtime broadcasts the INSERT directly to connected clients.
  },
};

// Future-email seam: registered as disabled no-op until a domain & provider are configured.
const emailAdapter: ChannelAdapter = {
  channel: 'email',
  enabled: false,
  async deliver() {
    // Intentionally a no-op: no outbound email or SMTP calls in this phase.
  },
};

const CHANNEL_ADAPTERS: Record<DeliveryChannel, ChannelAdapter> = {
  in_app: inAppAdapter,
  email: emailAdapter,
};

export async function deliver(
  channel: DeliveryChannel,
  notification: NotificationRecord
): Promise<void> {
  const adapter = CHANNEL_ADAPTERS[channel];
  if (!adapter || !adapter.enabled) return;
  await adapter.deliver(notification);
}
