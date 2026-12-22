import React from "react";
import {
  petGrowth,
  pets,
  xpAwards,
  type Pet,
  type VisiblePet,
  type rewards,
} from "../rewards";
import { setPetDisplay, usePetDisplay } from "../petDisplay";
import { LearningIcon } from "./DashboardVisuals";
import PetCompanion, { PetArt, petCharacters } from "./PetCompanion";
import dashboard from "./dashboard.module.css";
import styles from "./pet.module.css";

const choices: VisiblePet[] = ["companion", "dinosaur", "aquarium"];
const badges = {
  "first-correct": "flag",
  "five-questions": "trophy",
  "first-review": "medal",
} as const;
const options = {
  quizzes: "חיה בשאלונים ובתרגול",
  lessons: "חיה בזמן קריאת שיעורים",
  roam: "שוטטות מדי פעם בשיעור",
  speech: "משפטים של החיה בתרגול",
} as const;

export default function PetPanel({
  pet,
  progress,
  busy,
  select,
}: {
  pet: Pet;
  progress: ReturnType<typeof rewards>;
  busy: boolean;
  select: (pet: Pet) => void;
}) {
  const display = usePetDisplay();
  const { xp } = progress;
  const { stage, next, level } = petGrowth(xp);
  const bruno =
    pet !== "hidden" && progress.xp >= 85 && progress.xp % 115 === 85;
  return (
    <div className={styles.home}>
      <section className={dashboard.card} aria-label="חיה מלווה">
        {pet !== "hidden" && (
          <>
            <div className={styles.petHead}>
              <h2>החיה שלי</h2>
              <details className={styles.help}>
                <summary aria-label="איך החיה גדלה?">?</summary>
                <p>
                  מקבלים {xpAwards.firstCorrect} נקודות בפעם הראשונה שעונים נכון
                  על שאלה ו־{xpAwards.review} נקודות על סיום חזרה אישית. בשלב
                  חדש החיה גדלה, ובשלבים 3 ו־4 היא מקבלת קישוט.
                </p>
              </details>
            </div>
            <div className={styles.growth}>
              <PetCompanion key={pet} pet={pet} level={level} />
              <div className={styles.details}>
                <strong>{pets[pet]}</strong>
                <span className={styles.stage}>
                  שלב {level} · {stage.label}
                </span>
                {next && (
                  <progress
                    className={styles.progress}
                    aria-label="התקדמות לשלב הגדילה הבא"
                    value={xp - stage.xp}
                    max={next.xp - stage.xp}
                  />
                )}
                <small>
                  {xp} נקודות ניסיון ·{" "}
                  {next
                    ? `עוד ${next.xp - xp} לשלב ${level + 1}`
                    : "הגעתם לשלב הגדילה האחרון"}
                </small>
              </div>
            </div>
            <details className={styles.guide}>
              <summary>הופעה והתנהגות</summary>
              <div className={styles.options}>
                {(Object.keys(options) as (keyof typeof options)[]).map(
                  (option) => (
                    <label key={option}>
                      <input
                        type="checkbox"
                        checked={display[option]}
                        disabled={option === "roam" && !display.lessons}
                        onChange={(event) =>
                          setPetDisplay({
                            ...display,
                            [option]: event.target.checked,
                          })
                        }
                      />{" "}
                      {options[option]}
                    </label>
                  ),
                )}
                <small>ההגדרות נשמרות בדפדפן הזה.</small>
              </div>
            </details>
          </>
        )}
        <details
          key={pet === "hidden" ? "hidden" : "visible"}
          className={styles.guide}
        >
          <summary>
            {pet === "hidden" ? "בחירת חיה מלווה" : "החלפה או הסתרה"}
          </summary>
          <div className={styles.choices} role="group" aria-label="בחירת חיה">
            {choices.map((choice) => (
              <button
                key={choice}
                type="button"
                className={styles.choice}
                aria-pressed={choice === pet}
                disabled={busy}
                onClick={() => select(choice)}
              >
                <PetArt pet={choice} />
                {pets[choice]}
                <small>{petCharacters[choice].species}</small>
              </button>
            ))}
          </div>
          {pet !== "hidden" && (
            <button
              type="button"
              className={styles.hide}
              disabled={busy}
              onClick={() => select("hidden")}
            >
              כיבוי החיה בכל האתר
            </button>
          )}
        </details>
        {bruno && (
          <p className={styles.guest}>
            ברונו מארס הגיע לביקור. הדגים הזמינו אותו להופעת אורח באקווריום.
          </p>
        )}
      </section>
      <section className={dashboard.card} aria-label="הישגים">
        <h2>הישגים</h2>
        <ul className={styles.badges}>
          {progress.achievements.map(({ id, title, goal, earned }) => (
            <li
              key={id}
              className={styles.badge}
              data-earned={earned}
              data-badge={id}
            >
              <span className={styles.medallion} aria-hidden="true">
                <LearningIcon name={badges[id]} />
              </span>
              <strong>{title}</strong>
              <small>{earned ? "התג הושג" : goal}</small>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
