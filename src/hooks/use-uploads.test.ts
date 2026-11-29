import { MutationObserver, QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/http';
import { uploadRefusal } from '@/lib/uploads';
import { uploadMutation } from './use-uploads';

const STORED = {
  url: 'http://localhost:4000/uploads/articles/2026/11/glow-3f9c1a0b7d24.webp',
  path: 'articles/2026/11/glow-3f9c1a0b7d24.webp',
  contentType: 'image/webp',
  size: 2048,
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const file = () => new File([new Uint8Array([1, 2, 3])], 'glow.webp', { type: 'image/webp' });

/** Runs the hook's mutation the way `useMutation` does, without React. */
function observe() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const errors: unknown[] = [];
  // What the auth provider listens to: a 401 or 403 here signs the admin out
  client.getMutationCache().subscribe((event) => {
    if (event.type === 'updated' && event.action.type === 'error') errors.push(event.action.error);
  });
  return { observer: new MutationObserver(client, uploadMutation('articles')), errors };
}

describe('useUploadImage', () => {
  it('answers the stored image and sends the folder of the field', async () => {
    fetchMock.mockResolvedValueOnce(json(200, STORED));
    const { observer, errors } = observe();
    await expect(observer.mutate(file())).resolves.toEqual(STORED);
    expect(observer.getCurrentResult().isSuccess).toBe(true);
    expect((fetchMock.mock.calls[0]![1]?.body as FormData).get('folder')).toBe('articles');
    expect(errors).toEqual([]);
  });

  it('ends in error with the sentence for the refusal, where the auth provider sees it', async () => {
    fetchMock.mockResolvedValueOnce(
      json(415, { error: 'x', message: 'Not an image', statusCode: 415, requestId: 'r', details: [] }),
    );
    const { observer, errors } = observe();
    await expect(observer.mutate(file())).rejects.toBeInstanceOf(ApiError);
    const result = observer.getCurrentResult();
    expect(result.isError).toBe(true);
    expect(uploadRefusal(result.error)).toMatch(/^This file is not an image the shop accepts/);
    expect(errors).toHaveLength(1);
  });

  it('is pending while the file is sent, so the form can keep its save button off', async () => {
    let answer!: (response: Response) => void;
    fetchMock.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const { observer } = observe();
    const running = observer.mutate(file());
    await vi.waitFor(() => expect(observer.getCurrentResult().isPending).toBe(true));
    answer(json(413, { error: 'File too large', message: 'File too large', statusCode: 413 }));
    await running.catch(() => undefined);
    expect(observer.getCurrentResult().isPending).toBe(false);
    expect(uploadRefusal(observer.getCurrentResult().error)).toMatch(/^This file is too large/);
  });
});
