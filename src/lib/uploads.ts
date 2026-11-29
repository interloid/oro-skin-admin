import { errorMessage, isApiError } from './http';
import type { Upload } from './schemas';

/** The `folder` values of `POST /admin/uploads`: what the image is for. */
export const UPLOAD_FOLDERS = ['products', 'collections', 'articles', 'pages'] as const;
export type UploadFolder = (typeof UPLOAD_FOLDERS)[number];

/**
 * What the file picker offers. The API tells the type from the bytes and decides; this only keeps other
 * files out of the picker. SVG is left out on purpose: the API refuses it (it can carry scripts).
 */
export const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,image/avif,image/gif';

/**
 * The sentence to show when an upload fails. The size limit is the API's (`UPLOAD_MAX_BYTES`), so it is
 * not named here.
 */
export function uploadRefusal(error: unknown): string {
  if (!isApiError(error) || error.kind !== 'http') return errorMessage(error);
  switch (error.status) {
    case 413:
      return 'This file is too large to upload. Choose a smaller image, or save it at a lower size or quality first.';
    case 415:
      return 'This file is not an image the shop accepts. Use a JPEG, PNG, WebP, AVIF or GIF file (SVG is not accepted).';
    case 400: {
      const reasons = error.details.length > 0 ? error.details.join(' ') : error.message;
      return `The upload was refused: ${reasons.replace(/\.$/, '')}.`;
    }
    case 502:
      return 'The image could not be stored. Nothing was saved. Try again in a moment.';
    default:
      return errorMessage(error);
  }
}

/** Whether the portal can show the image: only an absolute http(s) URL (a path belongs to the storefront). */
export function isPreviewable(address: string): boolean {
  return /^https?:\/\/\S+$/i.test(address.trim());
}

/** "photo.png, 1200 × 1504 pixels" for the line under the field after an upload. */
export function describeUpload(fileName: string, upload: Upload): string {
  const size = upload.width && upload.height ? `, ${upload.width} × ${upload.height} pixels` : '';
  return `Uploaded ${fileName}${size}.`;
}
