import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __kaleHeywetDeferredPrompt?: BeforeInstallPromptEvent | null;
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() => {
    if (typeof window !== 'undefined' && window.__kaleHeywetDeferredPrompt) {
      return window.__kaleHeywetDeferredPrompt;
    }
    return null;
  });

  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isStandaloneDisplay = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
    const isIOSStandalone =
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    return isStandaloneDisplay || isIOSStandalone;
  });

  const ua = typeof window !== 'undefined' ? window.navigator.userAgent : '';
  const platform = typeof window !== 'undefined' ? window.navigator.platform : '';
  const maxTouchPoints = typeof window !== 'undefined' ? window.navigator.maxTouchPoints || 0 : 0;

  const isIOS =
    /iphone|ipad|ipod/i.test(ua) ||
    (platform === 'MacIntel' && maxTouchPoints > 1);
  const isIOSChrome = isIOS && /crios/i.test(ua);
  const isAndroid = /android/i.test(ua);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standaloneQuery = window.matchMedia?.('(display-mode: standalone)');
    const syncInstalledState = () => {
      const isStandaloneDisplay = standaloneQuery?.matches ?? false;
      const isIOSStandalone =
        Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
      setIsInstalled(isStandaloneDisplay || isIOSStandalone);
    };

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      const promptEvent = event as BeforeInstallPromptEvent;
      window.__kaleHeywetDeferredPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handleAppInstalled = () => {
      window.__kaleHeywetDeferredPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
    };

    syncInstalledState();
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    standaloneQuery?.addEventListener?.('change', syncInstalledState);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      standaloneQuery?.removeEventListener?.('change', syncInstalledState);
    };
  }, []);

  const install = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        window.__kaleHeywetDeferredPrompt = null;
        setDeferredPrompt(null);
      }
      return outcome;
    } catch {
      return 'unavailable';
    }
  }, [deferredPrompt]);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isIOSChrome,
    isAndroid,
    install,
  };
}
