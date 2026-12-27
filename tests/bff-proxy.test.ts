import { afterEach, describe, expect, it, vi } from 'vitest';
import { proxyBff } from '../functions/bff/_proxy.mjs';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('BFF job/status contract', () => {
  it('proxies to the backend job/status route without rewriting it to jobs', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ code: 0, data: { job: { status: 'pending' } } }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    ));
    vi.stubGlobal('fetch', fetchMock);

    const response = await proxyBff(
      new Request('https://dqfsuite.test/bff/dqf-tracker/job/status?job_id=42'),
      'dqf-tracker',
      'https://api.test',
    );

    expect(response.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      'https://api.test/dqf-tracker/job/status?job_id=42',
      expect.objectContaining({ method: 'GET' }),
    );
  });
});
