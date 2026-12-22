/* global HTMLElement */
import React, { useEffect, useRef, useState } from "react";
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
  const [active, setActive] = useState<{ id?: string } | null>(null);
  const section = useRef<HTMLElement>(null);
  const [pet, setPet] = useState<Pet>("hidden");
  const display = usePetDisplay();
  const account = session?.account;
  const service = session?.service;
  const reading = showPet && display.lessons;
  const loadPet = reading || (Boolean(active) && display.quizzes);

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
        <section
          aria-label="שאלות לשיעור"
          className="margin-top--lg"
          ref={section}
          tabIndex={-1}
        >
          <h2>שאלות לשיעור</h2>
          {active ? (
            <Quiz
              questions={questions}
              pet={pet}
              exitLabel="חזרה לשיעור"
              cancelLabel="ביטול השאלון"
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
              onExit={() => {
                setActive(null);
                section.current?.focus();
              }}
            />
          ) : (
            <button
              type="button"
              className="button button--primary"
              onClick={() =>
                setActive({
                  id: session?.service.sessionId(session.account),
                })
              }
            >
              התחלת השאלון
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
