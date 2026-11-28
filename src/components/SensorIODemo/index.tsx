import {useState} from 'react';
import styles from './styles.module.css';

const sources = {
  hardware: {label: 'חומרה', description: 'החיישן שולח אות נמוך לכניסת DIO ברובוט.'},
  simulation: {label: 'סימולציה', description: 'הסימולטור מספק אות נמוך בערוץ מדומה.'},
};

export default function SensorIODemo() {
  const [source, setSource] = useState<keyof typeof sources>('hardware');

  return (
    <figure className={styles.demo} dir="rtl" aria-label="מסלול האות מחיישן שבירת הקרן לרולר">
      <div className={styles['source-choice']}>
        <span>בחרו מאיפה מגיע האות</span>
        <div className={styles.buttons} role="group" aria-label="מצב ההרצה">
          <button type="button" aria-pressed={source === 'hardware'} onClick={() => setSource('hardware')}>
            {sources.hardware.label}
          </button>
          <button type="button" aria-pressed={source === 'simulation'} onClick={() => setSource('simulation')}>
            {sources.simulation.label}
          </button>
        </div>
      </div>

      <ol className={styles.flow} aria-label="שלבי העברת המדידה">
        <li className={styles.source} aria-live="polite">
          <strong>מקור האות</strong>
          <span>{sources[source].description}</span>
        </li>
        <li>
          <strong>שכבת ה־IO</strong>
          <span>מתרגמת את האות למדידה ״הקרן חסומה״.</span>
        </li>
        <li>
          <strong>הרולר ופקודת האיסוף</strong>
          <span>הרולר מקבל את המדידה. פקודת איסוף פעילה מסתיימת.</span>
        </li>
      </ol>
    </figure>
  );
}
