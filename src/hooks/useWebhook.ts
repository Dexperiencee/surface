import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import type { WebhookConfig, WebhookEvent } from '@/lib/webhook';

const BASE_RETRY_DELAY_MS = 1_000;
const MAX_RETRY_DELAY_MS = 30_000;

/**
 * Exponential backoff that respects a `Retry-After` header when the server
 * sends one on a 429 or 503 response (#411).
 *
 * If the error carries `retryAfterMs` (parsed from `Retry-After`), that value
 * is used as a floor so the hook never reconnects faster than the server asks.
 * Without a header the delay is capped at MAX_RETRY_DELAY_MS.
 */
function retryDelay(attemptIndex: number, error: unknown): number {
  const backoff = Math.min(BASE_RETRY_DELAY_MS * 2 ** attemptIndex, MAX_RETRY_DELAY_MS);
  if (error instanceof ApiError && error.retryAfterMs !== undefined) {
    return Math.max(backoff, error.retryAfterMs);
  }
  return backoff;
}

const WEBHOOK_KEY = ['store', 'webhook'] as const;

/** Fetch the merchant's current webhook configuration. */
export function useWebhookConfig() {
  return useQuery({
    queryKey: WEBHOOK_KEY,
    queryFn: () => api.get<WebhookConfig>('/store/webhook'),
    // A 404 means no webhook is configured yet — treat it as empty rather
    // than an error so the form renders with blank fields.
    retry: (failureCount, err: unknown) => {
      const status = (err as { status?: number }).status;
      if (status === 404) return false;
      return failureCount < 2;
    },
    // Respect server-sent Retry-After headers on 429/503; fall back to
    // exponential backoff capped at 30 s (#411).
    retryDelay,
  });
}

interface SaveWebhookInput {
  url: string;
  events: WebhookEvent[];
  enabled: boolean;
}

/** Create or update the merchant's webhook configuration. */
export function useSaveWebhookConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SaveWebhookInput) => api.put<WebhookConfig>('/store/webhook', input),
    onSuccess: (data) => {
      qc.setQueryData(WEBHOOK_KEY, data);
    },
  });
}
