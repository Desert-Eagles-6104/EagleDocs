/* global HTMLHeadingElement, HTMLParagraphElement */
import React, { useEffect, useId, useRef, useState } from "react";
import CodeBlock from "@theme/CodeBlock";
import {
  arrangeQuestions,
  evaluate,
  type Answer,
  type Question,
} from "../questions";
import { LearningIcon } from "./DashboardVisuals";
import type { Pet } from "../rewards";
import { usePetDisplay } from "../petDisplay";
import PetCompanion from "./PetCompanion";
import styles from "./quiz.module.css";

interface Props {
  questions: Question[];
  pet?: Pet;
  save?: (answers: Answer[]) => Promise<void>;
  onExit: () => void;
  exitLabel?: string;
  cancelLabel?: string;
}

function correctText(question: Question) {
  return question.options.find(({ id }) => id === question.correctOption)?.text;
}

export default function Quiz({
  questions,
  pet,
  save,
  onExit,
  exitLabel = "חזרה לתרגול",
  cancelLabel,
}: Props) {
  const name = useId();
  const [order] = useState(() => arrangeQuestions(questions));
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState("");
  const [status, setStatus] = useState<"ready" | "saving" | "saved" | "error">(
    "ready",
  );
  const position = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  const question = order[index];
  const answer = answers[index];
  const { quizzes } = usePetDisplay();
  const showPet = quizzes && pet && pet !== "hidden";

  useEffect(() => {
    position.current?.focus();
  }, [index]);
  useEffect(() => {
    if (answer) feedback.current?.focus();
  }, [answer]);

  async function next() {
    setSelected("");
    setIndex(index + 1);
    if (index + 1 === order.length && save) await saveAnswers();
  }

  async function saveAnswers() {
    if (!save) return;
    setStatus("saving");
    try {
      await save(answers);
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  if (!question) {
    const missed = answers.filter(({ correct }) => !correct);
    const correct = answers.length - missed.length;
    const message =
      missed.length === 0
        ? "כל התשובות היו נכונות. אפשר להמשיך לתרגול הבא."
        : correct > 0
          ? "כבר יש תשובות נכונות שאפשר לבנות עליהן. השאלות לחזרה מחכות כאן למטה."
          : "יש לך נקודת התחלה לחזרה. אפשר לעבור על ההסברים ולנסות שוב.";
    return (
      <section
        key="complete"
        className={`${styles.panel} ${styles.enter}`}
        aria-labelledby={`${name}-result`}
      >
        <header className={styles.result}>
          <span className={styles.symbol}>
            <LearningIcon name="spark" />
          </span>
          <h2 id={`${name}-result`} ref={position} tabIndex={-1}>
            התרגול הושלם
          </h2>
          <p>{message}</p>
          <div className={styles.score}>
            <div>
              <strong>
                {correct}
                <span> / {order.length}</span>
              </strong>
              <span>תשובות נכונות</span>
            </div>
            <div>
              <strong>{missed.length}</strong>
              <span>שאלות שכדאי לחזור עליהן</span>
            </div>
          </div>
        </header>
        {showPet && <PetCompanion pet={pet} compact reaction="finished" />}
        {missed.length > 0 && (
          <details className={styles.recap}>
            <summary>מעבר על השאלות לחזרה</summary>
            <ul>
              {missed.map(({ question: item }) => (
                <li key={item.id}>
                  <strong>{item.prompt}</strong>
                  {item.code && (
                    <div dir="ltr">
                      <CodeBlock language={item.code.language}>
                        {item.code.text}
                      </CodeBlock>
                    </div>
                  )}
                  <p>
                    תשובה נכונה · <bdi>{correctText(item)}</bdi>
                  </p>
                  <p>{item.explanation}</p>
                </li>
              ))}
            </ul>
          </details>
        )}
        <footer className={styles["result-footer"]}>
          {status === "saving" && <p role="status">שומרים את התשובות…</p>}
          {status === "saved" && <p role="status">התשובות נשמרו.</p>}
          {!save && <p>תרגול כאורח · התוצאות זמינות עד לסגירת הסבב.</p>}
          {status === "error" && (
            <p role="alert">
              השמירה לא הושלמה. אפשר לנסות שוב לפני שסוגרים את הסבב.
            </p>
          )}
          <div className={styles.buttons}>
            {status === "error" && (
              <button
                type="button"
                className="button button--secondary"
                onClick={saveAnswers}
              >
                ניסיון שמירה נוסף
              </button>
            )}
            <button
              type="button"
              className="button button--primary"
              disabled={status === "saving"}
              onClick={onExit}
            >
              <LearningIcon name="arrow" />
              {exitLabel}
            </button>
          </div>
        </footer>
      </section>
    );
  }

  return (
    <section className={styles.panel} aria-labelledby={`${name}-position`}>
      <header className={styles.header}>
        <div className={styles.questionHeading}>
          <h2 id={`${name}-position`} ref={position} tabIndex={-1}>
            שאלה {index + 1} מתוך {order.length}
          </h2>
          {cancelLabel && (
            <button
              type="button"
              className="button button--secondary button--sm"
              onClick={onExit}
            >
              {cancelLabel}
            </button>
          )}
        </div>
        <div className={styles.steps} aria-hidden="true">
          {order.map(({ id }, step) => (
            <span
              key={id}
              data-state={
                step < answers.length
                  ? "done"
                  : step === index
                    ? "active"
                    : "next"
              }
            />
          ))}
        </div>
      </header>
      {showPet && (
        <PetCompanion
          pet={pet}
          compact
          reaction={
            answer ? (answer.correct ? "cheer" : "encourage") : undefined
          }
          step={index * 2 + Number(Boolean(answer))}
        />
      )}
      <div key={question.id} className={styles.enter}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (selected && !answer)
              setAnswers([...answers, evaluate(question, selected)]);
          }}
        >
          <fieldset disabled={Boolean(answer)} className={styles.options}>
            <legend>{question.prompt}</legend>
            {question.code && (
              <div dir="ltr">
                <CodeBlock language={question.code.language}>
                  {question.code.text}
                </CodeBlock>
              </div>
            )}
            <div className={styles.choices}>
              {question.options.map((option) => {
                const state = !answer
                  ? selected === option.id
                    ? "selected"
                    : undefined
                  : option.id === question.correctOption
                    ? "correct"
                    : selected === option.id
                      ? "retry"
                      : undefined;
                return (
                  <label key={option.id} data-state={state}>
                    <input
                      type="radio"
                      name={name}
                      checked={selected === option.id}
                      onChange={() => setSelected(option.id)}
                    />
                    <bdi>{option.text}</bdi>
                    {state === "correct" && (
                      <span className={styles.marker}>תשובה נכונה</span>
                    )}
                    {state === "retry" && (
                      <span className={styles.marker}>התשובה שבחרת</span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>
          {!answer && (
            <div className={styles.buttons}>
              {save && index === 0 && <small>התוצאות יישמרו בסוף הסבב.</small>}
              <button
                type="submit"
                className="button button--primary"
                disabled={!selected}
              >
                בדיקת תשובה
              </button>
            </div>
          )}
        </form>
        {answer && (
          <div
            className={`${styles.feedback} ${styles.enter}`}
            data-correct={answer.correct}
          >
            <span className={styles.symbol}>
              <LearningIcon name={answer.correct ? "check" : "book"} />
            </span>
            <div>
              <p ref={feedback} tabIndex={-1}>
                <strong>{answer.correct ? "בדיוק!" : "הנה ההסבר"}</strong>
              </p>
              <p>
                {answer.correct ? null : (
                  <>
                    תשובה נכונה · <bdi>{correctText(question)}</bdi>
                    <br />
                  </>
                )}
                {question.explanation}
              </p>
            </div>
            <div className={styles.buttons}>
              <button
                type="button"
                className="button button--primary"
                onClick={next}
              >
                {index + 1 === order.length ? "לסיכום הסבב" : "לשאלה הבאה"}
                <LearningIcon name="arrow" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
