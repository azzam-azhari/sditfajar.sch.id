'use client';

import * as React from 'react';
import {
  uploadFormDataWithProgress,
  type UploadProgressState,
  type UploadResult,
  type UploadWithProgressOptions,
} from '@/lib/upload-with-progress';

export type UseUploadOptions = Omit<UploadWithProgressOptions, 'onProgress' | 'signal'>;

export function useUploadProgress() {
  const [progress, setProgress] = React.useState<UploadProgressState | null>(null);
  const abortRef = React.useRef<AbortController | null>(null);
  const resetTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearResetTimer = React.useCallback(() => {
    if (resetTimerRef.current !== null) {
      clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
  }, []);

  const reset = React.useCallback(() => {
    clearResetTimer();
    setProgress(null);
  }, [clearResetTimer]);

  const cancel = React.useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    clearResetTimer();
    setProgress(null);
  }, [clearResetTimer]);

  React.useEffect(() => {
    return () => {
      abortRef.current?.abort();
      clearResetTimer();
    };
  }, [clearResetTimer]);

  const upload = React.useCallback(
    async <T,>(
      url: string,
      formData: FormData,
      options: UseUploadOptions = {}
    ): Promise<UploadResult<T>> => {
      abortRef.current?.abort();
      clearResetTimer();
      const controller = new AbortController();
      abortRef.current = controller;

      const result = await uploadFormDataWithProgress<T>(url, formData, {
        ...options,
        signal: controller.signal,
        onProgress: (state) => {
          if (abortRef.current === controller) {
            setProgress(state);
          }
        },
      });

      if (abortRef.current === controller) {
        abortRef.current = null;
        if (result.cancelled) {
          setProgress(null);
        } else if (result.success) {
          resetTimerRef.current = setTimeout(() => {
            setProgress(null);
            resetTimerRef.current = null;
          }, 900);
        }
      }

      return result;
    },
    [clearResetTimer]
  );

  const isUploading = progress?.phase === 'uploading' || progress?.phase === 'processing';

  return { progress, isUploading, upload, cancel, reset };
}
