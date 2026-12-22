import React, { useState } from "react";
import { pets, type VisiblePet } from "../rewards";
import { usePetDisplay } from "../petDisplay";
import styles from "./pet.module.css";

export const petCharacters = {
  companion: {
    species: "חתול רובוטי",
    play: ["bounce", "peek", "spin"],
    cheer: "ביפ־ביפ! זה עבד.",
    encourage: "גם רובוטים עושים דיבאג.",
    finished: "ביפ! הסבב הסתיים.",
  },
  dinosaur: {
    species: "טריצרטופס",
    play: ["stomp", "peek", "wiggle"],
    cheer: "שאאגה קטנה לכבודך!",
    encourage: "צעד קטן לדינו זה עדיין צעד.",
    finished: "שלוש קרניים מצדיעות לך!",
  },
  aquarium: {
    species: "דג ליצן",
    play: ["bubbles", "swim", "spin"],
    cheer: "בלופ בלופ! יפה!",
    encourage: "אפשר לשחות לאט, אני פה.",
    finished: "הקפה אחרונה ונגמר! בלופ.",
  },
} as const;

export type PetReaction = "cheer" | "encourage" | "finished";
type PlayMotion = (typeof petCharacters)[VisiblePet]["play"][number];
export type PetMotion = PlayMotion | "roam" | "";

export function petReaction(pet: VisiblePet, reaction: PetReaction) {
  const character = petCharacters[pet];
  const index = { cheer: 0, encourage: 1, finished: 2 } as const;
  return { line: character[reaction], motion: character.play[index[reaction]] };
}

export function PetArt({ pet }: { pet: VisiblePet }) {
  return (
    <span className={styles.art} data-pet={pet} aria-hidden="true">
      <span className={styles.tail} />
      <span className={styles.feet} />
      <span className={styles.body} />
      <span className={styles.fin} />
      <span className={styles.face}>
        <span className={styles.eyes} />
        <span className={styles.smile} />
      </span>
      <span className={styles.accessory} />
    </span>
  );
}

export function PetSprite({
  pet,
  motion,
}: {
  pet: VisiblePet;
  motion: PetMotion;
}) {
  return (
    <span className={styles.motion} data-motion={motion}>
      <PetArt pet={pet} />
    </span>
  );
}

export default function PetCompanion({
  pet,
  level = 1,
  compact = false,
  reaction,
  step = 0,
}: {
  pet: VisiblePet;
  level?: number;
  compact?: boolean;
  reaction?: PetReaction;
  step?: number;
}) {
  const [play, setPlay] = useState({ count: 0, step: -1 });
  const { speech } = usePetDisplay();
  const character = petCharacters[pet];
  const response = reaction ? petReaction(pet, reaction) : null;
  const motion =
    play.step === step
      ? character.play[(play.count - 1) % character.play.length]
      : (response?.motion ?? "");

  return (
    <div className={styles.companion} data-compact={compact}>
      <button
        type="button"
        className={styles.petButton}
        data-growth={level}
        aria-label={`לשחק עם ${pets[pet]}`}
        onClick={() => setPlay(({ count }) => ({ count: count + 1, step }))}
      >
        <PetSprite
          pet={pet}
          motion={motion}
          key={`${step}-${play.count}-${motion}`}
        />
      </button>
      {speech && compact && (
        <span className={styles.message} role="status">
          {response?.line ?? ""}
        </span>
      )}
    </div>
  );
}
