import { lazy, Suspense, useLayoutEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Check, HelpCircle } from 'lucide-react';
import './styles/presentation.css';

const images = `${import.meta.env.BASE_URL}presentacion/`;
const Taxi = lazy(() => import('./components/cars/PresentationTaxi'));
const Epilogue = lazy(() => import('./components/PresentationEpilogue'));
const topics = [
  { title: 'Protección en choques', text: 'El riesgo de vuelco y deformación en choques' },
  { title: 'Seguridad con el paso del tiempo', text: 'Seguridad con el paso del tiempo' },
  { title: 'Energía', text: 'Energía' },
  { title: 'Error humano', text: '¿Es el error humano la causa del 94 % de los choques?' },
];
const introSlides = ['portada', 'problemas', 'proteccion', 'actualizaciones', 'energia', 'error-humano', 'datos'];
const introNames = ['Portada', 'Los desafíos', ...topics.map(topic => topic.title), 'Vamos a los datos'];
const finalSlides = ['final', 'presidente', 'definicion', 'debate'];
const finalNames = ['Situación inicial', '¿Y si fuera el presidente?', 'Definición de confiabilidad', '¿Podemos confiar?'];

export function Presentation({ hash }: { hash: string }) {
  const route = hash === '#decision' ? 'final' : hash.slice(1);
  const isEpilogue = finalSlides.includes(route);
  const slides = isEpilogue ? finalSlides : introSlides;
  const slideNames = isEpilogue ? finalNames : introNames;
  const slide = Math.max(0, slides.indexOf(route));
  const last = slides.length - 1;
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    const frame = frameRef.current;
    if (!viewport || !frame) return;

    // Fit the entire slide, keeping its layout in fixed design pixels.
    function fit() {
      if (!viewport || !frame) return;
      const scale = Math.min(viewport.clientWidth / frame.offsetWidth, viewport.clientHeight / frame.offsetHeight);
      frame.style.setProperty('--slide-scale', String(scale));
    }

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const next = slide + (event.key === 'ArrowRight' ? 1 : -1);
      if (next >= 0 && next <= last) window.location.hash = slides[next];
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slide, last, slides]);

  return (
    <div className="presentation-viewport" ref={viewportRef}>
    <main className="presentation" aria-label="Tesla y confiabilidad" ref={frameRef}>
      <div className="presentation-screen" key={isEpilogue ? route : slide}>
        {isEpilogue && (
          <Suspense fallback={<p role="status">Cargando el final…</p>}>
            <Epilogue step={route} />
          </Suspense>
        )}

        {!isEpilogue && slide === 0 && (
          <section className="presentation-hero" aria-labelledby="presentation-title">
            <img src={`${images}image1.png`} alt="" fetchPriority="high" />
            <header className="presentation-header">DATA4QUALITY 2026</header>
            <div className="presentation-hero-copy">
              <p>Tesla y confiabilidad</p>
              <h1 id="presentation-title">¿Te subirías<br />a un Tesla?</h1>
              <a className="presentation-link" href="#problemas">
                Ver los desafíos <ArrowRight size={18} aria-hidden="true" />
              </a>
            </div>
          </section>
        )}

        {!isEpilogue && slide > 0 && slide < last && (
          <section className="presentation-topics" aria-labelledby="topics-title">
            <div>
              <h2 id="topics-title">Problemas que busca resolver Tesla</h2>
              <ul className="presentation-list">
                {topics.map(({ title, text }, index) => {
                  const active = slide === index + 2;
                  const reached = slide >= index + 2;
                  const Marker = index === topics.length - 1 ? HelpCircle : Check;
                  return (
                    <li key={title} className={active ? 'is-current' : reached ? 'is-reached' : undefined}>
                      <span className="presentation-marker" aria-hidden="true">
                        {reached && <Marker />}
                      </span>
                      <span aria-current={active ? 'step' : undefined}>{text}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <img src={`${images}image2.png`} alt="Auto eléctrico conectado a un cargador Tesla" />
          </section>
        )}

        {!isEpilogue && slide === last && (
          <section className="presentation-end" aria-labelledby="data-title">
            <div className="presentation-end-copy">
              <h2 id="data-title">Vamos a<br />los datos</h2>
              <a className="presentation-link presentation-link-primary" href="#mapa">
                Abrir el mapa interactivo <ArrowUpRight size={19} aria-hidden="true" />
              </a>
            </div>
            <div className="presentation-taxi" role="img" aria-label="Taxi amarillo en tres dimensiones">
              <Suspense fallback={null}><Taxi /></Suspense>
            </div>
          </section>
        )}
      </div>

      <nav className="presentation-nav" aria-label="Navegación de diapositivas">
        {isEpilogue && <a className="epilogue-map-link" href="#mapa"><ArrowLeft size={20} aria-hidden="true" /> Volver al mapa</a>}
        <button type="button" aria-label="Diapositiva anterior" disabled={slide === 0} onClick={() => { window.location.hash = slides[slide - 1]; }}>
          <ArrowLeft size={20} aria-hidden="true" />
        </button>
        <div className="presentation-dots">
          {slides.map((id, index) => (
            <a key={id} href={`#${id}`} aria-label={slideNames[index]} aria-current={slide === index ? 'step' : undefined} />
          ))}
        </div>
        <span className="presentation-count" role="status" aria-label={`Diapositiva ${slide + 1} de ${slides.length}: ${slideNames[slide]}`}>{slide + 1} / {slides.length}</span>
        <button type="button" aria-label="Diapositiva siguiente" disabled={slide === last} onClick={() => { window.location.hash = slides[slide + 1]; }}>
          <ArrowRight size={20} aria-hidden="true" />
        </button>
      </nav>
    </main>
    </div>
  );
}
