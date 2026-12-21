import React, { useState } from "react";
import { calculateCurrent } from "./model";
import styles from "./styles.module.css";

const format = new Intl.NumberFormat("he-IL", { maximumFractionDigits: 1 });
const limiterLabels = {
  none: "אף מגבלה אינה פעילה",
  stator: "מגבלת Stator פעילה",
  supply: "מגבלת Supply פעילה",
};

type SliderProps = {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
};

function Slider({ label, value, unit, min, max, step, onChange }: SliderProps) {
  return (
    <label className={styles.slider}>
      <span>
        {label}{" "}
        <bdi dir="ltr">
          {value} {unit}
        </bdi>
      </span>
      <input
        type="range"
        dir="ltr"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={`${value} ${unit}`}
        onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

export default function CurrentLimitDemo() {
  const [request, setRequest] = useState(6);
  const [backEmf, setBackEmf] = useState(2);
  const [statorLimit, setStatorLimit] = useState(100);
  const [supplyLimit, setSupplyLimit] = useState(60);
  const result = calculateCurrent(request, backEmf, statorLimit, supplyLimit);

  return (
    <section className={styles.demo} dir="rtl" aria-label="השוואת מגבלות זרם">
      <div className={styles.settings}>
        <Slider
          label="מתח מבוקש"
          value={request}
          unit="V"
          min={0}
          max={12}
          step={0.5}
          onChange={setRequest}
        />
        <Slider
          label="מתח נגדי מהסיבוב"
          value={backEmf}
          unit="V"
          min={0}
          max={10}
          step={0.5}
          onChange={setBackEmf}
        />
        <Slider
          label="מגבלת Stator"
          value={statorLimit}
          unit="A"
          min={10}
          max={140}
          step={5}
          onChange={setStatorLimit}
        />
        <Slider
          label="מגבלת Supply"
          value={supplyLimit}
          unit="A"
          min={5}
          max={120}
          step={5}
          onChange={setSupplyLimit}
        />
      </div>
      <div className={styles.measurements} aria-live="polite">
        <strong>{limiterLabels[result.limiter]}</strong>
        <span>
          מתח בפועל <bdi dir="ltr">{format.format(result.motorVolts)} V</bdi>
        </span>
        <label>
          Stator <bdi dir="ltr">{format.format(result.statorAmps)} A</bdi>
          <meter dir="ltr" min={0} max={140} value={result.statorAmps} />
        </label>
        <label>
          Supply <bdi dir="ltr">{format.format(result.supplyAmps)} A</bdi>
          <meter dir="ltr" min={0} max={140} value={result.supplyAmps} />
        </label>
      </div>
    </section>
  );
}
