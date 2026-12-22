import React, { useState } from "react";
import Link from "@docusaurus/Link";
import { useCatalog } from "../catalog";
import { growthStages, pets, type VisiblePet } from "../rewards";
import {
  PetSprite,
  petCharacters,
  petReaction,
  type PetMotion,
} from "./PetCompanion";
import styles from "./pet.module.css";

const characters: VisiblePet[] = ["companion", "dinosaur", "aquarium"];
const motionLabels: Record<PetMotion, string> = {
  "": "עמידה",
  bounce: "קפיצה",
  peek: "הצצה",
  spin: "סיבוב",
  stomp: "רקיעה",
  wiggle: "נענוע",
  bubbles: "בועות",
  swim: "שחייה",
  roam: "שוטטות בשיעור",
};

export default function PetPreview() {
  const { lessons } = useCatalog();
  const readingLesson = lessons.find(
    ({ kind, questions }) => kind === "lesson" && questions.length > 0,
  );
  const [pet, setPet] = useState<VisiblePet>("companion");
  const [level, setLevel] = useState(1);
  const [action, setAction] = useState("idle");
  const [run, setRun] = useState(0);
  const character = petCharacters[pet];
  const actions = {
    idle: { label: "עמידה", motion: "" as const, line: "" },
    play1: {
      label: motionLabels[character.play[0]],
      motion: character.play[0],
      line: "",
    },
    play2: {
      label: motionLabels[character.play[1]],
      motion: character.play[1],
      line: "",
    },
    play3: {
      label: motionLabels[character.play[2]],
      motion: character.play[2],
      line: "",
    },
    roam: { label: motionLabels.roam, motion: "roam" as const, line: "" },
    cheer: { label: "תשובה נכונה", ...petReaction(pet, "cheer") },
    encourage: { label: "תשובה שגויה", ...petReaction(pet, "encourage") },
    finished: { label: "סיום סבב", ...petReaction(pet, "finished") },
  };
  const selected = actions[action as keyof typeof actions];

  return (
    <details id="pet-preview" className={styles.lab}>
      <summary>תצוגת פיתוח לחיות</summary>
      <div className={styles.labControls}>
        <label>
          דמות{" "}
          <select
            value={pet}
            onChange={(event) => setPet(event.target.value as VisiblePet)}
          >
            {characters.map((character) => (
              <option key={character} value={character}>
                {pets[character]}
              </option>
            ))}
          </select>
        </label>
        <label>
          שלב גדילה{" "}
          <select
            value={level}
            onChange={(event) => setLevel(Number(event.target.value))}
          >
            {growthStages.map(({ label }, index) => (
              <option key={label} value={index + 1}>
                {index + 1} · {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          תגובה{" "}
          <select
            value={action}
            onChange={(event) => setAction(event.target.value)}
          >
            {Object.entries(actions).map(([id, { label }]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="button button--secondary button--sm"
          onClick={() => setRun((count) => count + 1)}
        >
          הפעלה מחדש
        </button>
        {readingLesson && (
          <Link
            className="button button--primary button--sm"
            to={`${readingLesson.url}?petPreview=${pet}&petLevel=${level}`}
            target="_blank"
            rel="noopener"
          >
            שוטטות בשיעור אמיתי
          </Link>
        )}
      </div>
      <div
        className={styles.labTrack}
        aria-label={`${pets[pet]}, שלב ${level}`}
      >
        <div className={styles.petButton} data-growth={level}>
          <PetSprite
            pet={pet}
            motion={selected.motion}
            key={`${pet}-${level}-${action}-${run}`}
          />
        </div>
        <span className={styles.message} role="status">
          {selected.line}
        </span>
      </div>
    </details>
  );
}
