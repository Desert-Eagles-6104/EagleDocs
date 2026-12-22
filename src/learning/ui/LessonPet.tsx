/* global document, window, HTMLButtonElement */
import React, { useEffect, useRef, useState } from "react";
import { pets, type VisiblePet } from "../rewards";
import { PetSprite, petCharacters, type PetMotion } from "./PetCompanion";
import styles from "./pet.module.css";

export default function LessonPet({
  pet,
  roam,
  previewLevel,
}: {
  pet: VisiblePet;
  roam: boolean;
  previewLevel?: number;
}) {
  const preview = previewLevel !== undefined;
  const launcher = useRef<HTMLButtonElement>(null);
  const plays = useRef(0);
  const [animation, setAnimation] = useState<{
    motion: PetMotion;
    run: number;
  }>({
    motion: preview ? "roam" : "",
    run: 0,
  });

  useEffect(() => {
    if (!roam) return;
    let timer: number;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function schedule() {
      timer = window.setTimeout(
        () => {
          if (
            !document.hidden &&
            !reduceMotion.matches &&
            launcher.current &&
            !launcher.current.matches(":hover, :focus-visible")
          ) {
            setAnimation(({ run }) => ({ motion: "roam", run: run + 1 }));
          }
          schedule();
        },
        16000 + Math.random() * 16000,
      );
    }
    schedule();
    return () => window.clearTimeout(timer);
  }, [roam]);

  const motion =
    !roam && !preview && animation.motion === "roam" ? "" : animation.motion;
  return (
    <div className={styles.dock}>
      <button
        type="button"
        className={styles.launcher}
        data-growth={previewLevel}
        ref={launcher}
        aria-label={
          preview
            ? `להפעיל שוב את השוטטות של ${pets[pet]}`
            : `לשחק עם ${pets[pet]}`
        }
        onClick={() => {
          const moves = petCharacters[pet].play;
          const next = preview ? "roam" : moves[plays.current++ % moves.length];
          setAnimation(({ run }) => ({ motion: next, run: run + 1 }));
        }}
      >
        <PetSprite pet={pet} motion={motion} key={animation.run} />
      </button>
    </div>
  );
}
