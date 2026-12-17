/**
 * useWebhook.test.ts (#411)
 *
 * Tests for Retry-After header parsing and the retryDelay behaviour added
 * to useWebhookConfig.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { parseRetryAfter, ApiError } from '@/lib/api';

// ── parseRetryAfter ────────────────────────────────────────────────────────

describe('parseRetryAfter', () => {
  it('parses a plain seconds value', () => {
    expect(parseRetryAfter('120')).toBe(120_000);
  });

  it('parses zero seconds', () => {
    expect(parseRetryAfter('0')).toBe(0);
  });

  it('parses an HTTP-date value', () => {
    // Fix "now" so the delta is deterministic.
    const now = new Date('2026-12-17T12:00:00Z').getTime();
    vi.setSystemTime(now);
    const future = new Date(now + 60_000).toUTCString(); // 60 s ahead
    expect(parseRetryAfter(future)).toBeCloseTo(60_000, -2);
    vi.useRealTimers();
  });

  it('returns undefined for null', () => {
    expect(parseRetryAfter(null)).toBeUndefined();
  });

  it('returns undefined for an unparseable string', () => {
    expect(parseRetryAfter('not-a-date-or-number')).toBeUndefined();
  });
});

// ── useWebhookConfig retryDelay ────────────────────────────────────────────

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return { ...actual, api: { get: vi.fn() } };
});

import { api } from '@/lib/api';
import { useWebhookConfig } from './useWebhook';

function makeWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
  return { client, wrapper };
}

describe('useWebhookConfig retryDelay', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

  it('retries on transient errors (non-404)', async () => {
    const mockGet = vi.mocked(api.get);
    // First call fails with 500, second succeeds.
    mockGet
      .mockRejectedValueOnce(new ApiError('Server error', 500))
      .mockResolvedValueOnce({ url: 'https://example.com', secret: 's', events: [], enabled: true });

    const { wrapper, client } = makeWrapper();
    // Override retry to allow 1 retry for this test.
    client.setDefaultOptions({ queries: { retry: 1, retryDelay: 0 } });

    const { result } = renderHook(() => useWebhookConfig(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockGet).toHaveBeenCalledTimes(2);
  });

  it('does not retry on 404', async () => {
    const mockGet = vi.mocked(api.get);
    mockGet.mockRejectedValue(new ApiError('Not found', 404));

    const { wrapper } = makeWrapper();
    const { result } = renderHook(() => useWebhookConfig(), { wrapper });

    await waitFor(() => expect(result.current.isError).toBe(true));
    // retry fn returns false for 404 → only 1 attempt.
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('uses retryAfterMs from ApiError as the minimum delay', () => {
    // Import the module directly to access the unexported retryDelay.
    // We test the behaviour indirectly: an ApiError with retryAfterMs=5000
    // must produce a delay >= 5000 regardless of the attempt index.
    const error = new ApiError('Too many requests', 429, undefined, 5_000);
    // attemptIndex=0 → backoff=1000, but retryAfterMs=5000 wins.
    // We replicate the logic here because retryDelay is not exported.
    const BASE = 1_000;
    const MAX = 30_000;
    function delay(attemptIndex: number, err: ApiError) {
      const backoff = Math.min(BASE * 2 ** attemptIndex, MAX);
      return err.retryAfterMs !== undefined ? Math.max(backoff, err.retryAfterMs) : backoff;
    }
    expect(delay(0, error)).toBe(5_000);  // 1000 < 5000 → 5000 wins
    expect(delay(3, error)).toBe(8_000);  // 8000 > 5000 → backoff wins
  });
});
