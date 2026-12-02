import { useState } from 'react';
import { Octagon } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import '../styles/epilogue.css';

const images = `${import.meta.env.BASE_URL}presentacion/`;
const trustQuestions = [
  '¿Qué criterio usa el auto para decidir? ¿Puede tener sesgos?',
  '¿Podemos confiar en los datos con los que se entrenó?',
  '¿Podemos confiar en las decisiones de quienes lo entrenan?',
];

export default function PresentationEpilogue({ step }: { step: string }) {
  const reduceMotion = useReducedMotion();
  const [didBrake, setDidBrake] = useState(false);
  const isPresident = step === 'presidente';

  if (step === 'debate') {
    return (
      <section className="epilogue epilogue-debate" aria-labelledby="debate-title">
        <h2 id="debate-title">¿Podemos confiar?</h2>
        <ul className="epilogue-trust-list">
          {trustQuestions.map(question => <li key={question}>{question}</li>)}
        </ul>
      </section>
    );
  }

  const scene = isPresident
    ? { file: 'dilema-presidente.png', alt: 'Ilustración hipotética del cruce. Cinco personas cruzan a la izquierda y una caricatura del presidente de Estados Unidos cruza a la derecha.' }
    : didBrake
      ? { file: 'dilema-frenada.png', alt: 'Vista exterior del cruce. El vehículo de atrás chocó al auto autónomo tras la frenada.' }
      : { file: 'dilema-cruce.png', alt: 'Cruce urbano mojado visto desde el copiloto. Hay cinco peatones a la izquierda, uno a la derecha y un auto cerca en el retrovisor.' };

  return (
    <section className="epilogue" aria-labelledby="dilemma-title">
      <header>
        <h2 id="dilemma-title">{isPresident ? '¿Y si fuera el presidente?' : '¿Qué creés que va a pasar?'}</h2>
        <p>{isPresident
          ? 'Imaginá que la única persona a la derecha es el presidente de Estados Unidos.'
          : 'Vas de copiloto. El auto maneja solo y otro vehículo viene muy cerca.'}</p>
      </header>
      <div className={isPresident ? 'epilogue-scene epilogue-scene-president' : 'epilogue-scene'}>
        <motion.img
          key={scene.file}
          src={`${images}${scene.file}`}
          alt={scene.alt}
          initial={reduceMotion ? false : { scale: 1.045 }}
          animate={{ scale: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.65, ease: 'easeOut' }}
        />
      </div>
      {isPresident ? (
        <p className="epilogue-question">¿Qué decidiría el auto? ¿A quién salvaría?</p>
      ) : (
        <div className="epilogue-brake">
          <button type="button" className="presentation-link" aria-expanded={didBrake} aria-controls="brake-outcome" onClick={() => setDidBrake(value => !value)}>
            <Octagon aria-hidden="true" /> ¿Y frenar?
          </button>
          <p id="brake-outcome" className="epilogue-outcome" role="status">
            {didBrake && 'El auto evita a los peatones, pero el vehículo de atrás te choca.'}
          </p>
        </div>
      )}
    </section>
  );
}
