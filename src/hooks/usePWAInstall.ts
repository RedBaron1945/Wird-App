/**
 * هوك إدارة تثبيت التطبيق (PWA) مع التقاط مبكّر لحدث beforeinstallprompt
 * على مستوى النافذة حتى لا يضيع قبل تحميل واجهة تسجيل الدخول.
 */
import { useEffect, useState } from 'react';

// حدث المتصفح الذي يسمح بإظهار نافذة «تثبيت التطبيق» (غير موجود في أنواع TypeScript الافتراضية)
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

// نلتقط الحدث فور تحميل الصفحة ونحفظه، ونبلّغ كل المكوّنات المستمعة عند تغيّره
let capturedDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<(event: BeforeInstallPromptEvent | null) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event: Event) => {
    event.preventDefault();
    capturedDeferredPrompt = event as BeforeInstallPromptEvent;
    promptListeners.forEach((cb) => cb(capturedDeferredPrompt));
  });

  window.addEventListener('appinstalled', () => {
    capturedDeferredPrompt = null;
    promptListeners.forEach((cb) => cb(null));
  });
}

// يحدد نوع الجهاز (آيفون/أندرويد) وهل التطبيق مثبّت ومفتوح كتطبيق مستقل
function detectPlatform() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { isInstalled: false, isIOS: false, isAndroid: false, isMobile: false };
  }

  const isInstalled =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;

  const ua = window.navigator.userAgent.toLowerCase();
  const isIOS =
    /iphone|ipad|ipod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  const isAndroid = /android/.test(ua);

  return {
    isInstalled,
    isIOS,
    isAndroid,
    isMobile: isIOS || isAndroid,
  };
}

// هوك يوفّر للأزرار: هل يمكن التثبيت؟ ودالة لإظهار نافذة التثبيت
export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => capturedDeferredPrompt,
  );
  const [platform, setPlatform] = useState(detectPlatform);

  useEffect(() => {
    setPlatform(detectPlatform());
    setDeferredPrompt(capturedDeferredPrompt);

    const onPromptChange = (event: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(event);
    };
    const onInstalled = () => {
      setPlatform((prev) => ({ ...prev, isInstalled: true }));
      setDeferredPrompt(null);
    };

    promptListeners.add(onPromptChange);
    window.addEventListener('appinstalled', onInstalled);

    return () => {
      promptListeners.delete(onPromptChange);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = async () => {
    const promptEvent = deferredPrompt || capturedDeferredPrompt;
    if (!promptEvent) return false;
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      capturedDeferredPrompt = null;
      setDeferredPrompt(null);
      setPlatform((prev) => ({ ...prev, isInstalled: true }));
      promptListeners.forEach((cb) => cb(null));
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled: platform.isInstalled,
    isIOS: platform.isIOS,
    isAndroid: platform.isAndroid,
    isMobile: platform.isMobile,
    install,
  };
}
