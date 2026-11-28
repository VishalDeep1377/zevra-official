export const DEFAULT_DAILY_TOKEN_LIMIT = 16000;

export interface UserTokenQuota {
  tokensUsed: number;
  tokenLimit: number;
  remaining: number;
  resetsAt: string;
  isExhausted: boolean;
}

export function formatTimeUntilReset(resetsAtIso: string): string {
  const diffMs = Math.max(0, new Date(resetsAtIso).getTime() - Date.now());
  const totalMins = Math.ceil(diffMs / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours <= 0) return `${mins}m`;
  return `${hours}h ${mins}m`;
}
