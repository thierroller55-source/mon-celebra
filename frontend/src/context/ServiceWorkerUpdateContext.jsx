import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

const ServiceWorkerUpdateContext = createContext(null);

export function ServiceWorkerUpdateProvider({ children }) {
  const [hasUpdate, setHasUpdate] = useState(false);
  const pendingWorkerRef = useRef(null);
  const shouldReloadRef = useRef(false);

  const reload = useCallback(() => {
    const worker = pendingWorkerRef.current;
    if (!worker) return;
    pendingWorkerRef.current = null;
    shouldReloadRef.current = true;
    setHasUpdate(false);
    worker.postMessage({ type: 'SKIP_WAITING' });
  }, []);

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !import.meta.env.PROD) return undefined;

    let active = true;

    const activatePending = (worker) => {
      pendingWorkerRef.current = worker;
      if (active) setHasUpdate(true);
    };

    const onUpdateFound = (registration) => () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          activatePending(worker);
        }
        if (worker.state === 'redundant' && pendingWorkerRef.current === worker) {
          pendingWorkerRef.current = null;
          if (active) setHasUpdate(false);
        }
      });
    };

    navigator.serviceWorker.addEventListener('controllerchange', () => {
      pendingWorkerRef.current = null;
      if (active) setHasUpdate(false);
      if (!shouldReloadRef.current) return;
      shouldReloadRef.current = false;
      window.location.reload();
    });

    navigator.serviceWorker.ready
      .then((registration) => {
        if (!active) return;
        if (registration.waiting && navigator.serviceWorker.controller) {
          activatePending(registration.waiting);
        }
        registration.addEventListener('updatefound', onUpdateFound(registration));
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(() => ({ hasUpdate, reload }), [hasUpdate, reload]);

  return (
    <ServiceWorkerUpdateContext.Provider value={value}>
      {children}
    </ServiceWorkerUpdateContext.Provider>
  );
}

export function useServiceWorkerUpdate() {
  const ctx = useContext(ServiceWorkerUpdateContext);
  if (!ctx) {
    throw new Error('useServiceWorkerUpdate doit etre utilise a l interieur de ServiceWorkerUpdateProvider.');
  }
  return ctx;
}
