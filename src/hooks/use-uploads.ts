import { useMutation } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { api } from '@/lib/api';
import type { UploadFolder } from '@/lib/uploads';

/**
 * `POST /admin/uploads`: stores one image. A mutation (not a bare call) so the auth provider sees a 401
 * or 403 like any other write. Nothing cached changes: an upload alters no product, page or article
 * until its address is saved in one.
 */
export function useUploadImage(folder: UploadFolder) {
  return useMutation(uploadMutation(folder));
}

/** The options of `useUploadImage`, apart so a test can run them without React. */
export function uploadMutation(folder: UploadFolder) {
  return {
    mutationKey: ['admin', 'uploads', folder] as const,
    mutationFn: (file: File) => api.admin.upload(file, file.name, folder),
  };
}

/**
 * Counts the uploads running in the image fields of one form, for its save button: a form saved while an
 * upload runs would be sent without the image. Pass `onBusyChange` to each `ImageInput`.
 */
export function useUploadsRunning() {
  const [count, setCount] = useState(0);
  const onBusyChange = useCallback((busy: boolean) => setCount((current) => current + (busy ? 1 : -1)), []);
  return { uploading: count > 0, onBusyChange };
}
