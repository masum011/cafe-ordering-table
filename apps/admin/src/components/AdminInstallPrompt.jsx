import { useEffect, useState } from 'react';

const DISMISSED_KEY = 'apnatea-admin-install-prompt-dismissed';

export function AdminInstallPrompt() {
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isVisible, setIsVisible] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    if (isStandalone || window.localStorage.getItem(DISMISSED_KEY) === 'true') {
      return;
    }

    setIsVisible(true);

    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };

    const handleAppInstalled = () => {
      window.localStorage.setItem(DISMISSED_KEY, 'true');
      setIsVisible(false);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const dismissPrompt = () => {
    window.localStorage.setItem(DISMISSED_KEY, 'true');
    setIsVisible(false);
  };

  const installApp = async () => {
    if (!installPrompt) {
      setShowInstructions(true);
      return;
    }

    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    setInstallPrompt(null);

    if (choice.outcome === 'accepted') {
      window.localStorage.setItem(DISMISSED_KEY, 'true');
      setIsVisible(false);
    } else {
      setShowInstructions(true);
    }
  };

  if (!isVisible) {
    return null;
  }

  return (
    <aside
      aria-label="Install ApnaTea Admin"
      className="fixed inset-x-4 bottom-4 z-[100] mx-auto max-w-md rounded-2xl border border-[#1B4D3E]/15 bg-white p-4 shadow-2xl"
    >
      <div className="flex items-start gap-3">
        <img
          src="/assets/aistudio/admin-app-icon.svg"
          alt=""
          className="h-11 w-11 shrink-0 rounded-xl"
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-stone-900">Install ApnaTea Admin</p>
          <p className="mt-1 text-sm text-stone-600">
            Add the staff dashboard to your device for quick access.
          </p>
        </div>
      </div>

      {showInstructions && (
        <p className="mt-3 rounded-lg bg-stone-50 p-3 text-sm text-stone-600">
          Open your browser menu and choose Install app. On iPhone or iPad, use Share, then Add to
          Home Screen.
        </p>
      )}

      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={dismissPrompt}
          className="rounded-lg px-3 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100"
        >
          Not now
        </button>
        <button
          type="button"
          onClick={installApp}
          className="rounded-lg bg-[#1B4D3E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#163f32]"
        >
          {installPrompt ? 'Install app' : 'How to install'}
        </button>
      </div>
    </aside>
  );
}
