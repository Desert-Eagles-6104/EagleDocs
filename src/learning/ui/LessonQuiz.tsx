import React, { useEffect, useState } from "react";
import type { Lesson } from "../questions";
import type { Pet } from "../rewards";
import { usePetDisplay } from "../petDisplay";
import { AccountScope, type SignedIn } from "./AccountScope";
import LessonPet from "./LessonPet";
import Quiz from "./Quiz";

function Checkpoint({
  lesson,
  showPet,
  session,
}: {
  lesson?: Lesson;
  showPet: boolean;
  session: SignedIn | null;
}) {
  const [quizReady, setQuizReady] = useState(false);
  const [active, setActive] = useState<{ id?: string } | null>(null);
  const [pet, setPet] = useState<Pet>("hidden");
  const display = usePetDisplay();
  const account = session?.account;
  const service = session?.service;
  const reading = showPet && display.lessons;
  const loadPet = reading || (quizReady && display.quizzes);

  useEffect(() => {
    if (!account || !service || !loadPet) return;
    let current = true;
    void service.petPreference(account).then(
      (preference) => {
        if (current) setPet(preference);
      },
      () => {
        if (current) setPet("hidden");
      },
    );
    return () => {
      current = false;
    };
  }, [account, service, loadPet]);

  const available = lesson?.questions ?? [];
  const required = available.filter(
    ({ checkpointVersion }) => checkpointVersion !== undefined,
  );
  const questions = required.length ? required : available.slice(0, 10);
  const id = active?.id;

  return (
    <>
      {reading && pet !== "hidden" && !active && (
        <LessonPet pet={pet} roam={display.roam} />
      )}
      {questions.length > 0 && (
        <section aria-label="שאלות לשיעור" className="margin-top--lg">
          <h2>שאלות לשיעור</h2>
          {active ? (
            <Quiz
              questions={questions}
              pet={pet}
              exitLabel="חזרה לשיעור"
              save={
                session && id
                  ? (answers) =>
                      session.service.save(
                        session.account,
                        id,
                        "lesson",
                        answers,
                      )
                  : undefined
              }
              onExit={() => setActive(null)}
            />
          ) : (
            <button
              type="button"
              className={`button button--${quizReady ? "primary" : "secondary"}`}
              onClick={() => {
                if (quizReady) {
                  setActive({
                    id: session?.service.sessionId(session.account),
                  });
                } else {
                  setQuizReady(true);
                }
              }}
            >
              {quizReady
                ? required.length
                  ? "התחלת בדיקת הבנה"
                  : "התחלת תרגול"
                : "פתיחת שאלון"}
            </button>
          )}
        </section>
      )}
    </>
  );
}

export default function LessonQuiz({
  lesson,
  showPet,
}: {
  lesson?: Lesson;
  showPet: boolean;
}) {
  const { lessons } = usePetDisplay();
  if (!lesson && (!showPet || !lessons)) return null;
  return (
    <AccountScope>
      {(session) => (
        <Checkpoint lesson={lesson} showPet={showPet} session={session} />
      )}
    </AccountScope>
  );
}
