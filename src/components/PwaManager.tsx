import React, { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import { Download, PlusSquare, RefreshCw, Share, Sparkles, WifiOff, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { detectStandalone, useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

const CURRENT_VERSION = '1.0.0';

function isNavigatorOnline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine;
}

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isInstalling, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        disabled={isInstalling}
        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#F2B705] px-2.5 text-xs font-semibold text-[#0A0A0C] whitespace-nowrap shrink-0 transition hover:brightness-105 disabled:opacity-60 sm:min-h-[40px] sm:gap-2 sm:px-3.5"
      >
        <Download className="h-3.5 w-3.5" />
        {isInstalling ? 'Установка...' : 'Установить'}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#F2B705]/45 bg-[#F2B705]/10 px-2.5 text-xs font-semibold text-[#F2B705] whitespace-nowrap shrink-0 transition hover:bg-[#F2B705]/20 sm:min-h-[40px] sm:px-3"
        >
          <Download className="h-3.5 w-3.5" />
          На экран
        </button>

        {showIOSGuide && <IOSInstallSheet onClose={() => setShowIOSGuide(false)} />}
      </>
    );
  }

  return null;
};

const IOSInstallSheet: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div
    className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center"
    role="dialog"
    aria-modal="true"
    onClick={onClose}
  >
    <div
      className="w-full max-w-sm rounded-t-3xl border border-[#26262C] bg-[#141418] p-6 sm:rounded-3xl"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[#32323C] sm:hidden" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-[#F4F4F5]">Установка на iPhone / iPad</h3>
          <p className="mt-1 text-xs text-[#9A9AA6]">Работает как отдельное приложение даже без сети</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#9A9AA6] hover:bg-[#222229] hover:text-[#F4F4F5]"
          aria-label="Закрыть инструкцию"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <ol className="mt-5 space-y-3.5 text-sm text-[#D4D4DC]">
        <li className="flex items-start gap-3 rounded-xl bg-[#0D0D11] p-3">
          <Share className="mt-0.5 h-5 w-5 shrink-0 text-[#F2B705]" />
          <span>
            <strong className="text-[#F4F4F5]">Шаг 1:</strong> Нажмите кнопку{' '}
            <strong className="text-[#F4F4F5]">«Поделиться»</strong> в нижней панели Safari.
          </span>
        </li>
        <li className="flex items-start gap-3 rounded-xl bg-[#0D0D11] p-3">
          <PlusSquare className="mt-0.5 h-5 w-5 shrink-0 text-[#F2B705]" />
          <span>
            <strong className="text-[#F4F4F5]">Шаг 2:</strong> Выберите пункт{' '}
            <strong className="text-[#F4F4F5]">«На экран «Домой»»</strong> и нажмите «Добавить».
          </span>
        </li>
      </ol>

      <button
        type="button"
        onClick={onClose}
        className="mt-5 min-h-[44px] w-full rounded-xl bg-[#F2B705] text-sm font-semibold text-[#0A0A0C]"
      >
        Понятно
      </button>
    </div>
  </div>
);

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="pointer-events-none fixed top-13 right-3 left-3 z-40 flex items-center gap-2 rounded-xl border border-[#F2B705]/40 bg-[#141418]/92 px-3 py-1.5 text-[11px] font-medium text-[#F4F4F5] shadow-lg backdrop-blur-md sm:right-auto sm:max-w-md lg:top-auto lg:bottom-6 lg:left-4 lg:px-3.5 lg:py-2 lg:text-xs"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#F2B705] lg:h-4 lg:w-4" />
      <span className="truncate leading-snug">Офлайн-режим: видоискатель, сетки и AR-позы работают автономно</span>
    </div>
  );
};

export const PwaManager: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isInstalling, install } = usePWAInstall();

  // Priority 1: Update popup (strictly online-guarded)
  const [showUpdatePopup, setShowUpdatePopup] = useState(false);
  // Priority 2: Welcome popup on first standalone launch
  const [showWelcomePopup, setShowWelcomePopup] = useState(false);
  // Priority 3: Android delayed install modal
  const [showInstallModal, setShowInstallModal] = useState(false);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: !import.meta.env.DEV,
    onRegisterError(error) {
      console.warn('SW registration error:', error);
    },
  });

  // Clean up any stale dev service workers left over from earlier sessions so dev HTML isn't served stale
  useEffect(() => {
    if (!import.meta.env.DEV || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        for (const reg of registrations) {
          reg.unregister().catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  // Strict online-guarded update notification (SW update or version.json bump)
  useEffect(() => {
    if (needRefresh && isNavigatorOnline()) {
      window.pwaPopupActive = true;
      setShowUpdatePopup(true);
    }
  }, [needRefresh]);

  useEffect(() => {
    const checkVersion = async () => {
      if (!isNavigatorOnline()) return;
      try {
        const res = await fetch(`./version.json?cache-bust=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const storedVersion = localStorage.getItem('appVersion');
        if (storedVersion && data?.version && data.version !== CURRENT_VERSION && isNavigatorOnline()) {
          window.pwaPopupActive = true;
          setShowUpdatePopup(true);
        } else if (!storedVersion && data?.version) {
          localStorage.setItem('appVersion', data.version);
        }
      } catch {
        // Silent catch offline or transient network errors
      }
    };

    if (isNavigatorOnline()) {
      checkVersion();
    }
    const interval = window.setInterval(checkVersion, 15 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [isOnline]);

  // Priority 2: First standalone launch welcome celebration with confetti
  useEffect(() => {
    if (!detectStandalone()) return;
    if (window.pwaPopupActive) return;

    const alreadySeen =
      localStorage.getItem('hasSeenWelcome') || localStorage.getItem('installed_welcome_shown');
    if (!alreadySeen) {
      window.pwaPopupActive = true;
      setShowWelcomePopup(true);
      try {
        confetti({
          particleCount: 75,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore confetti error in reduced environments
      }
    }
  }, []);

  // Priority 3: Gentle delayed install modal on Android/Chrome (after 12s dwell, never on arrival)
  useEffect(() => {
    if (!isInstallable || isInstalled) return;
    const dismissedForever = localStorage.getItem('pwaPromptedForever_v1');
    if (dismissedForever) return;

    const timer = window.setTimeout(() => {
      if (!window.pwaPopupActive) {
        window.pwaPopupActive = true;
        setShowInstallModal(true);
      }
    }, 12000);

    return () => window.clearTimeout(timer);
  }, [isInstallable, isInstalled]);

  const releasePopupLock = () => {
    window.pwaPopupActive = false;
    window.dispatchEvent(new CustomEvent('pwa-popup-closed'));
  };

  const handleConfirmUpdate = () => {
    localStorage.setItem('appVersion', CURRENT_VERSION);
    setShowUpdatePopup(false);
    releasePopupLock();
    if (needRefresh && typeof updateServiceWorker === 'function') {
      updateServiceWorker(true);
    } else if (isNavigatorOnline()) {
      window.location.reload();
    }
  };

  const handleCloseWelcome = () => {
    localStorage.setItem('hasSeenWelcome', 'true');
    localStorage.setItem('installed_welcome_shown', 'true');
    setShowWelcomePopup(false);
    releasePopupLock();
  };

  const handleDismissInstall = () => {
    localStorage.setItem('pwaPromptedForever_v1', 'true');
    setShowInstallModal(false);
    releasePopupLock();
  };

  const handleAcceptInstall = async () => {
    const ok = await install();
    if (ok) {
      setShowInstallModal(false);
      releasePopupLock();
    }
  };

  return (
    <>
      <OfflineIndicator />

      {/* Priority 1: Update Available Modal */}
      {showUpdatePopup && isOnline && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#26262C] bg-[#141418] p-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2B705]/15 text-[#F2B705]">
              <RefreshCw className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-semibold text-[#F4F4F5]">Приложение обновилось!</h3>
            <p className="mt-2 text-sm text-[#9A9AA6]">
              Пользоваться стало ещё удобнее. Нажмите «Начать», чтобы применить обновление.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setShowUpdatePopup(false);
                  releasePopupLock();
                }}
                className="min-h-[44px] flex-1 rounded-xl border border-[#26262C] text-sm font-medium text-[#D4D4DC]"
              >
                Позже
              </button>
              <button
                type="button"
                onClick={handleConfirmUpdate}
                className="min-h-[44px] flex-1 rounded-xl bg-[#F2B705] text-sm font-semibold text-[#0A0A0C]"
              >
                Начать
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Priority 2: Standalone Welcome Celebration Modal */}
      {showWelcomePopup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#F2B705]/40 bg-[#141418] p-6 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F2B705]/15 text-[#F2B705]">
              <Sparkles className="h-6 w-6" />
            </div>
            <h3 className="text-xl font-bold text-[#F4F4F5]">Добро пожаловать в КадрМастер!</h3>
            <p className="mt-2 text-sm leading-relaxed text-[#9A9AA6]">
              Приложение установлено на устройство и готово помогать со светом, композицией и AR-позами даже
              без подключения к интернету.
            </p>
            <button
              type="button"
              onClick={handleCloseWelcome}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-[#F2B705] text-sm font-semibold text-[#0A0A0C]"
            >
              Начать съёмку
            </button>
          </div>
        </div>
      )}

      {/* Priority 3: Android / Desktop Install Prompt */}
      {showInstallModal && isInstallable && !isInstalled && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#26262C] bg-[#141418] p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold text-[#F4F4F5]">Установить КадрМастер</h3>
                <p className="mt-1 text-xs text-[#9A9AA6]">
                  Мгновенный запуск с рабочего стола и полная работа видоискателя без интернета.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDismissInstall}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9A9AA6] hover:bg-[#222229]"
                aria-label="Закрыть"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={handleDismissInstall}
                className="min-h-[44px] flex-1 rounded-xl border border-[#26262C] text-sm font-medium text-[#D4D4DC]"
              >
                Не сейчас
              </button>
              <button
                type="button"
                onClick={handleAcceptInstall}
                disabled={isInstalling}
                className="min-h-[44px] flex-1 rounded-xl bg-[#F2B705] text-sm font-semibold text-[#0A0A0C]"
              >
                {isInstalling ? 'Установка...' : 'Установить'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
