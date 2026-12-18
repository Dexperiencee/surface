import { useAuthStore } from '@/stores/authStore';
import { mockFetch } from '@/test/utils';
import { api, ApiError, request } from './api';

describe('api client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    useAuthStore.setState({ user: null, token: null, isAuthenticated: false });
  });

  it('unwraps the success envelope and sends the bearer token', async () => {
    useAuthStore.setState({ token: 'tok', isAuthenticated: true });
    const fetch = mockFetch({
      'GET /api/v1/store': { body: { success: true, data: { name: 'Shop' } } },
    });
    await expect(api.get('/store')).resolves.toEqual({ name: 'Shop' });
    const [, init] = fetch.mock.calls[0];
    expect((init!.headers as Record<string, string>).Authorization).toBe('Bearer tok');
  });

  it('keeps pagination for list endpoints', async () => {
    mockFetch({
      'GET /api/v1/products': {
        body: { success: true, data: [], pagination: { page: 1, limit: 20, total: 0, pages: 1 } },
      },
    });
    const page = await api.getPage<{ pagination: { total: number } }>('/products', {
      search: '',
      limit: 20,
    });
    expect(page.pagination.total).toBe(0);
  });

  it('raises ApiError with a fixed message and never echoes untrusted server text', async () => {
    mockFetch({
      'POST /api/v1/products': {
        status: 400,
        body: {
          success: false,
          error: '<img src=x onerror="alert(1)">',
          details: [{ field: 'sku', message: '<script>alert(1)</script>' }],
        },
      },
    });
    const err = await api.post('/products', {}).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({
      status: 400,
      message: 'Check the information you entered and try again.',
      details: [{ field: 'sku', message: 'Check this field and try again.' }],
    });
    expect(JSON.stringify(err)).not.toContain('<script>');
    expect((err as Error).message).not.toContain('<img');
  });

  it('signs out when the server rejects the session', async () => {
    useAuthStore.setState({ token: 'expired', isAuthenticated: true });
    mockFetch({
      'GET /api/v1/auth/me': {
        status: 401,
        body: { success: false, error: 'Invalid or expired token' },
      },
    });
    await expect(api.get('/auth/me')).rejects.toThrow('Your session has expired. Sign in again.');
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('reports network failures clearly', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(api.get('/store')).rejects.toMatchObject({
      status: 0,
      message: expect.stringMatching(/Cannot reach/),
    });
  });

  describe('5xx retry behaviour (#375)', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it('retries on 503 and succeeds on the next attempt', async () => {
      let calls = 0;
      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation(() => {
          calls++;
          if (calls === 1) {
            return Promise.resolve(new Response(null, { status: 503 }));
          }
          return Promise.resolve(
            new Response(JSON.stringify({ success: true, data: { ok: true } }), { status: 200 }),
          );
        }),
      );
      const p = request<{ ok: boolean }>('GET', '/store', { baseDelayMs: 10 });
      await vi.runAllTimersAsync();
      await expect(p).resolves.toEqual({ ok: true });
      expect(calls).toBe(2);
    });

    it('throws ApiError after exhausting all retries', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response(null, { status: 503 })),
      );
      const p = request('GET', '/store', { maxRetries: 2, baseDelayMs: 10 });
      await vi.runAllTimersAsync();
      await expect(p).rejects.toMatchObject({ status: 503 });
    });

    it('does not retry on 400 or 404', async () => {
      let calls = 0;
      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation(() => {
          calls++;
          return Promise.resolve(
            new Response(JSON.stringify({ success: false }), { status: 400 }),
          );
        }),
      );
      await expect(request('GET', '/store', { baseDelayMs: 10 })).rejects.toMatchObject({
        status: 400,
      });
      expect(calls).toBe(1);
    });

    it('honours the Retry-After header delay', async () => {
      let calls = 0;
      vi.stubGlobal(
        'fetch',
        vi.fn().mockImplementation(() => {
          calls++;
          if (calls === 1) {
            const headers = new Headers({ 'Retry-After': '5' });
            return Promise.resolve(new Response(null, { status: 503, headers }));
          }
          return Promise.resolve(
            new Response(JSON.stringify({ success: true, data: null }), { status: 200 }),
          );
        }),
      );
      const p = request('GET', '/store', { baseDelayMs: 1 });
      // Advance only 4 999 ms — Retry-After says 5 s, so fetch must not have fired yet.
      await vi.advanceTimersByTimeAsync(4_999);
      expect(calls).toBe(1);
      await vi.runAllTimersAsync();
      await p;
      expect(calls).toBe(2);
    });
  });
});
