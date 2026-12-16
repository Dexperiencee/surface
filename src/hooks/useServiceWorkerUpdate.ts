import { useEffect } from 'react';
import { toast } from 'sonner';

export function useServiceWorkerUpdate() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.getRegistration().then((registration) => {
      if (!registration) return;

      const notify = (reg: ServiceWorkerRegistration) => {
        if (!reg.waiting) return;

        toast('Update available', {
          description: 'A new version of StellarPOS is ready.',
          duration: Infinity,
          action: {
            label: 'Refresh to update',
            onClick: () => {
              reg.waiting!.postMessage({ type: 'SKIP_WAITING' });
              window.location.reload();
            },
          },
        });
      };

      // An update may already be waiting (e.g. the tab was open during deploy).
      if (registration.waiting) {
        notify(registration);
        return;
      }

      registration.addEventListener('updatefound', () => {
        const incoming = registration.installing;
        if (!incoming) return;
        incoming.addEventListener('statechange', () => {
          if (incoming.state === 'installed' && navigator.serviceWorker.controller) {
            notify(registration);
          }
        });
      });
    });
  }, []);
}
