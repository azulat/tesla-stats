import React from 'react';
import ReactDOM from 'react-dom/client';
import { Presentation } from './Presentation';
import { FullscreenButton } from './components/FullscreenButton';
import './styles/theme.css';

const Map = React.lazy(() => import('./App').then(({ App }) => ({ default: App })));

function Site() {
  const hash = React.useSyncExternalStore(subscribeToHash, () => window.location.hash);

  return (
    <>
      {hash === '#mapa' ? (
        <React.Suspense fallback={<p role="status">Cargando el mapa…</p>}>
          <Map />
        </React.Suspense>
      ) : (
        <Presentation hash={hash} />
      )}
      <FullscreenButton />
    </>
  );
}

function subscribeToHash(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Site />
  </React.StrictMode>
);
