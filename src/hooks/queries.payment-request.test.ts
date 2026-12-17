/**
 * queries.payment-request.test.ts (#403)
 *
 * Verifies that usePaymentRequest has gcTime: 0 so the query is garbage-
 * collected immediately when the last subscriber unmounts, stopping the
 * polling interval as soon as the checkout modal closes.
 */
import { renderHook, act, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { usePaymentRequest } from './queries';

vi.mock('@/lib/api', () => ({
  default: {
    get: vi.fn(),
  },
}));

import api from '@/lib/api';

function makeClient() {
  return new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
}

function wrapper(client: QueryClient) {
  return ({ children }: { children: React.ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);
}

describe('usePaymentRequest', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

  it('has gcTime: 0 so the query is removed immediately after unmount (#403)', async () => {
    const mockGet = vi.mocked(api.get);
    mockGet.mockResolvedValue({ id: 'req_1', status: 'pending' });

    const client = makeClient();
    const { unmount } = renderHook(() => usePaymentRequest('req_1'), {
      wrapper: wrapper(client),
    });

    await waitFor(() =>
      expect(client.getQueryState(['payment-requests', 'req_1'])?.data).toBeDefined(),
    );

    // Before unmount the query is active.
    expect(client.getQueryState(['payment-requests', 'req_1'])).not.toBeNull();

    unmount();

    // With gcTime: 0 the query is removed from the cache synchronously on the
    // next scheduler tick — no waiting for a 5-minute default window.
    await act(async () => { await Promise.resolve(); });

    expect(client.getQueryState(['payment-requests', 'req_1'])).toBeUndefined();
  });

  it('polling fires every 4 s while status is pending', async () => {
    const mockGet = vi.mocked(api.get);
    mockGet.mockResolvedValue({ id: 'req_1', status: 'pending' });

    const client = makeClient();
    renderHook(() => usePaymentRequest('req_1'), { wrapper: wrapper(client) });

    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(1));

    await act(async () => {
      vi.advanceTimersByTime(4_000);
      await Promise.resolve();
    });
    expect(mockGet).toHaveBeenCalledTimes(2);
  });

  it('polling stops when status is no longer pending', async () => {
    const mockGet = vi.mocked(api.get);
    mockGet.mockResolvedValue({ id: 'req_1', status: 'paid' });

    const client = makeClient();
    renderHook(() => usePaymentRequest('req_1'), { wrapper: wrapper(client) });

    await waitFor(() => expect(mockGet).toHaveBeenCalledTimes(1));

    await act(async () => {
      vi.advanceTimersByTime(8_000);
      await Promise.resolve();
    });
    // refetchInterval returns false for non-pending → no further polls.
    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('does not fetch when id is null', () => {
    const mockGet = vi.mocked(api.get);
    const client = makeClient();
    renderHook(() => usePaymentRequest(null), { wrapper: wrapper(client) });

    expect(mockGet).not.toHaveBeenCalled();
  });
});
