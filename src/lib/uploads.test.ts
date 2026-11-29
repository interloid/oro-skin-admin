import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { ApiError } from './http';
import { describeUpload, isPreviewable, uploadRefusal } from './uploads';

const BASE = 'http://localhost:4000/api';

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}

function apiError(status: number, message: string, details: string[] = []): Response {
  return json(status, { error: message, message, statusCode: status, requestId: 'req-1', details });
}

const STORED = {
  url: 'http://localhost:4000/uploads/products/2026/11/serum-3f9c1a0b7d24.png',
  path: 'products/2026/11/serum-3f9c1a0b7d24.png',
  contentType: 'image/png',
  size: 182344,
  width: 1200,
  height: 1504,
};

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const png = () => new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'Serum Bottle.png', { type: 'image/png' });

async function refusalOf(response: Response): Promise<unknown> {
  fetchMock.mockResolvedValueOnce(response);
  return api.admin.upload(png(), 'Serum Bottle.png', 'products').catch((error: unknown) => error);
}

describe('api.admin.upload', () => {
  it('posts the file and the folder as multipart, with the cookies and no content-type of its own', async () => {
    fetchMock.mockResolvedValueOnce(json(200, STORED));
    await expect(api.admin.upload(png(), 'Serum Bottle.png', 'products')).resolves.toEqual(STORED);

    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${BASE}/admin/uploads`);
    expect(init?.method).toBe('POST');
    expect(init?.credentials).toBe('include');
    // fetch writes multipart/form-data with its boundary only when no header says otherwise
    expect(init?.headers).toBeUndefined();
    const body = init?.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect(body.get('folder')).toBe('products');
    const file = body.get('file') as File;
    expect(file.name).toBe('Serum Bottle.png');
    expect(file.size).toBe(4);
  });

  it('accepts an answer without width and height', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { ...STORED, width: undefined, height: undefined }));
    const stored = await api.admin.upload(png(), 'a.gif', 'pages');
    expect(stored.width).toBeUndefined();
  });

  it('sends the same file again after a refresh', async () => {
    fetchMock
      .mockResolvedValueOnce(apiError(401, 'Unauthorized'))
      .mockResolvedValueOnce(json(200, { user: {} }))
      .mockResolvedValueOnce(json(200, STORED));
    await expect(api.admin.upload(png(), 'Serum Bottle.png', 'collections')).resolves.toEqual(STORED);
    const retried = fetchMock.mock.calls[2]![1]?.body as FormData;
    expect(retried.get('folder')).toBe('collections');
    expect((retried.get('file') as File).size).toBe(4);
  });

  it('refuses an answer without a url', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { path: 'x' }));
    await expect(api.admin.upload(png(), 'a.png', 'products')).rejects.toMatchObject({ kind: 'shape' });
  });
});

describe('uploadRefusal', () => {
  it('says a 413 is too large, without naming a limit the API may have changed', async () => {
    const error = await refusalOf(apiError(413, 'File too large'));
    expect(uploadRefusal(error)).toBe(
      'This file is too large to upload. Choose a smaller image, or save it at a lower size or quality first.',
    );
  });

  it('names the accepted types for a 415', async () => {
    const error = await refusalOf(
      apiError(415, 'The file is not an image that can be uploaded: only JPEG, PNG, WebP, AVIF and GIF are accepted'),
    );
    expect(uploadRefusal(error)).toBe(
      'This file is not an image the shop accepts. Use a JPEG, PNG, WebP, AVIF or GIF file (SVG is not accepted).',
    );
  });

  it("gives the API's reason for a 400, every detail when there are several", async () => {
    expect(uploadRefusal(await refusalOf(apiError(400, 'The file is empty')))).toBe(
      'The upload was refused: The file is empty.',
    );
    const many = await refusalOf(
      apiError(400, 'Validation failed', ['folder must be one of: products, collections, articles, pages']),
    );
    expect(uploadRefusal(many)).toBe(
      'The upload was refused: folder must be one of: products, collections, articles, pages.',
    );
  });

  it('says nothing was stored for a 502', async () => {
    const error = await refusalOf(apiError(502, 'The file store did not answer'));
    expect(uploadRefusal(error)).toBe('The image could not be stored. Nothing was saved. Try again in a moment.');
  });

  it("falls back to the API's own message, and to the network sentence", async () => {
    expect(uploadRefusal(await refusalOf(apiError(503, 'The request took too long')))).toBe(
      'The request took too long',
    );
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const offline = await api.admin.upload(png(), 'a.png', 'products').catch((error: unknown) => error);
    expect(offline).toBeInstanceOf(ApiError);
    expect(uploadRefusal(offline)).toMatch(/^Could not reach the Oroskin API/);
  });
});

describe('isPreviewable', () => {
  it('shows only absolute http(s) addresses', () => {
    expect(isPreviewable(STORED.url)).toBe(true);
    expect(isPreviewable(' https://cdn.example.com/a.webp ')).toBe(true);
    expect(isPreviewable('/images/serum.webp')).toBe(false);
    expect(isPreviewable('')).toBe(false);
    expect(isPreviewable('javascript:alert(1)')).toBe(false);
    expect(isPreviewable('https://')).toBe(false);
  });
});

describe('describeUpload', () => {
  it('names the file and its size in pixels when the API knows it', () => {
    expect(describeUpload('serum.png', STORED)).toBe('Uploaded serum.png, 1200 × 1504 pixels.');
    expect(describeUpload('a.gif', { ...STORED, width: undefined, height: undefined })).toBe('Uploaded a.gif.');
  });
});
