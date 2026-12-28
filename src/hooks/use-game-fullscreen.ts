'use client';

import * as React from 'react';

export function useGameFullscreen(containerRef: React.RefObject<HTMLDivElement | null>) {
  const [isNativeFullscreen, setIsNativeFullscreen] = React.useState(false);
  const [isFallbackFullscreen, setIsFallbackFullscreen] = React.useState(false);
  const isFullscreen = isNativeFullscreen || isFallbackFullscreen;

  React.useEffect(() => {
    const onFullscreenChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  React.useEffect(() => {
    if (!isFallbackFullscreen) return;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsFallbackFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFallbackFullscreen]);

  const toggleFullscreen = React.useCallback(async () => {
    if (typeof document === 'undefined') return;
    if (isFullscreen) {
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        // Abaikan bila keluar fullscreen gagal
      }
      setIsFallbackFullscreen(false);
      return;
    }

    const el = containerRef.current;
    const isTabletOrDesktop = window.matchMedia('(min-width: 768px)').matches;

    if (
      isTabletOrDesktop &&
      document.fullscreenEnabled &&
      el &&
      typeof el.requestFullscreen === 'function'
    ) {
      try {
        await Promise.race([
          el.requestFullscreen(),
          new Promise<void>((resolve) => {
            window.setTimeout(resolve, 300);
          }),
        ]);
        if (document.fullscreenElement === el) {
          setIsNativeFullscreen(true);
          el.scrollTo({ top: 0, left: 0 });
          return;
        }
      } catch {
        // Fallback ke overlay viewport penuh
      }
    }
    setIsFallbackFullscreen(true);
    el?.scrollTo({ top: 0, left: 0 });
  }, [containerRef, isFullscreen]);

  return { isFullscreen, toggleFullscreen };
}
