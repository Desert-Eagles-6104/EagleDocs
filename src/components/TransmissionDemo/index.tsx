import React, { useState } from "react";
import styles from "./styles.module.css";

type Props = {
  inputTeeth: number;
  outputTeeth: number;
};

type ReadingProps = {
  label: string;
  value: number;
  unit: string;
};

const format = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 3 });
const minimumPosition = -8;
const maximumPosition = 8;

function Reading({ label, value, unit }: ReadingProps) {
  return (
    <div className={styles.reading}>
      <strong>{label}</strong>
      <div>
        <bdi dir="ltr">{format.format(value)}</bdi> {unit}
      </div>
    </div>
  );
}

function RatioSelect({
  referenceRatio,
  value,
  onChange,
}: {
  referenceRatio: number;
  value: number;
  onChange: (ratio: number) => void;
}) {
  return (
    <label>
      יחס תמסורת בתצורת הבקר
      <select
        dir="ltr"
        value={value}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
      >
        {[referenceRatio / 2, referenceRatio, referenceRatio * 2].map(
          (ratio) => (
            <option key={ratio} value={ratio}>
              {ratio}:1
            </option>
          ),
        )}
      </select>
    </label>
  );
}

type GearProps = {
  teeth: number;
  diameter: number;
  center: number;
  rotations: number;
  toothOffsetDegrees?: number;
  className: string;
};

function Gear({
  teeth,
  diameter,
  center,
  rotations,
  toothOffsetDegrees = 0,
  className,
}: GearProps) {
  const toothSize = 144 / teeth;
  return (
    <div
      className={`${styles.gear} ${className}`}
      style={
        {
          left: `${center}%`,
          width: `${diameter}%`,
          transform: `translate(-50%, -50%) rotate(${rotations * 360}deg)`,
          "--tooth-size": `${toothSize}%`,
        } as React.CSSProperties
      }
    >
      {Array.from({ length: teeth }, (_, tooth) => (
        <span
          className={styles.tooth}
          key={tooth}
          style={{
            transform: `rotate(${(tooth * 360) / teeth + toothOffsetDegrees}deg)`,
          }}
        />
      ))}
      <span className={styles.rim} />
      <span className={styles.mark} />
      <span className={styles.hub} />
    </div>
  );
}

export default function TransmissionDemo({ inputTeeth, outputTeeth }: Props) {
  const referenceRatio = outputTeeth / inputTeeth;
  const [rotorPosition, setRotorPosition] = useState(0);
  const [configuredRatio, setConfiguredRatio] = useState(referenceRatio);
  const [zeroRotor, setZeroRotor] = useState(0);
  const [reversed, setReversed] = useState(false);
  const sign = reversed ? -1 : 1;
  const mechanismPosition = rotorPosition / referenceRatio;
  // The meshing circles meet at their pitch radii, which scale with tooth count.
  const trainWidth = 78;
  const inputDiameter = trainWidth / (1 + referenceRatio);
  const outputDiameter = trainWidth - inputDiameter;
  const trainStart = (100 - trainWidth) / 2;

  return (
    <section className={styles.demo} dir="rtl" aria-label="מיקום ונקודת אפס">
      <div className={styles.diagram} aria-hidden="true">
        <Gear
          teeth={inputTeeth}
          diameter={inputDiameter}
          center={100 - trainStart - inputDiameter / 2}
          rotations={rotorPosition}
          className={styles["input-gear"]}
        />
        <Gear
          teeth={outputTeeth}
          diameter={outputDiameter}
          center={trainStart + outputDiameter / 2}
          rotations={-mechanismPosition}
          toothOffsetDegrees={180 / outputTeeth}
          className={styles["output-gear"]}
        />
      </div>
      <div className={styles.legend}>
        <span>
          <i className={styles["input-gear"]} /> ציר המנוע · {inputTeeth} שיניים
        </span>
        <span>
          <i className={styles["output-gear"]} /> ציר המנגנון · {outputTeeth}{" "}
          שיניים
        </span>
      </div>
      <div className={`${styles.controls} ${styles.motion}`}>
        <label>
          <span>
            מיקום ציר המנוע <bdi dir="ltr">{format.format(rotorPosition)}</bdi>{" "}
            סיבובים
          </span>
          <input
            dir="ltr"
            type="range"
            min={minimumPosition}
            max={maximumPosition}
            step={0.25}
            value={rotorPosition}
            aria-valuetext={`${format.format(rotorPosition)} סיבובים`}
            onChange={(event) =>
              setRotorPosition(event.currentTarget.valueAsNumber)
            }
          />
        </label>
        <button
          type="button"
          className={`button button--secondary ${styles["zero-button"]}`}
          disabled={rotorPosition > maximumPosition - 1}
          onClick={() => setRotorPosition(rotorPosition + 1)}
        >
          סובבו את ציר המנוע פעם אחת
        </button>
      </div>
      <Reading
        label="מיקום ציר המנגנון ביחס להתחלה"
        value={mechanismPosition}
        unit="סיבובים"
      />
      <details className={styles.calibration}>
        <summary>בדיקת קריאת המיקום בבקר</summary>
        <div className={styles.controls}>
          <RatioSelect
            referenceRatio={referenceRatio}
            value={configuredRatio}
            onChange={setConfiguredRatio}
          />
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={reversed}
              onChange={(event) => setReversed(event.currentTarget.checked)}
            />
            היפוך סימן המדידה
          </label>
          <button
            type="button"
            className={`button button--secondary ${styles["zero-button"]}`}
            onClick={() => setZeroRotor(rotorPosition)}
          >
            קבעו את המיקום הנוכחי כאפס
          </button>
        </div>
        <div className={styles.readings} aria-live="polite">
          <Reading
            label="מיקום המנגנון לפי הבקר"
            value={(sign * (rotorPosition - zeroRotor)) / configuredRatio}
            unit="סיבובים"
          />
          <Reading
            label="המקום שנבחר כאפס ביחס להתחלה"
            value={zeroRotor / referenceRatio}
            unit="סיבובי מנגנון"
          />
        </div>
      </details>
    </section>
  );
}

export function TransmissionSpeedDemo({ inputTeeth, outputTeeth }: Props) {
  const referenceRatio = outputTeeth / inputTeeth;
  const [rotorRps, setRotorRps] = useState(0);
  const [configuredRatio, setConfiguredRatio] = useState(referenceRatio);
  const unit = "סיבובים לשנייה";

  return (
    <section
      className={styles.demo}
      dir="rtl"
      aria-label="המרת מהירות בין הצירים"
    >
      <div className={styles.controls}>
        <label>
          <span>
            מהירות ציר המנוע <bdi dir="ltr">{rotorRps}</bdi> {unit}
          </span>
          <input
            dir="ltr"
            type="range"
            min={0}
            max={80}
            step={1}
            value={rotorRps}
            aria-valuetext={`${rotorRps} ${unit}`}
            onChange={(event) => setRotorRps(event.currentTarget.valueAsNumber)}
          />
        </label>
        <RatioSelect
          referenceRatio={referenceRatio}
          value={configuredRatio}
          onChange={setConfiguredRatio}
        />
      </div>
      <div className={styles.readings} aria-live="polite">
        <Reading
          label="מהירות ציר המנגנון בפועל"
          value={rotorRps / referenceRatio}
          unit={unit}
        />
        <Reading
          label="מהירות המנגנון לפי הבקר"
          value={rotorRps / configuredRatio}
          unit={unit}
        />
      </div>
    </section>
  );
}
