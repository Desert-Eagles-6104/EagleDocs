import styles from './styles.module.css';

type Props = {
  src: string;
  alt: string;
  width: number;
  target: { x: number; y: number; from?: 'right' | 'below' };
};

const FRAME_WIDTH = 660;
const FRAME_HEIGHT = 275;

export default function SimulationScreenshot({src, alt, width, target}: Props) {
  return (
    <a
      className={styles.frame}
      dir="ltr"
      style={{aspectRatio: `${FRAME_WIDTH} / ${FRAME_HEIGHT}`}}
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${alt} (פתיחת הצילום המקורי בכרטיסייה חדשה)`}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        style={{width: `${width / FRAME_WIDTH * 100}%`}}
      />
      <span
        aria-hidden="true"
        className={styles.arrow}
        data-from={target.from ?? 'right'}
        style={{left: `${target.x / FRAME_WIDTH * 100}%`, top: `${target.y / FRAME_HEIGHT * 100}%`}}
      />
    </a>
  );
}
