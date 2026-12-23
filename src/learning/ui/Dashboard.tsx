/* global HTMLElement */
import React, { useEffect, useMemo, useRef, useState } from "react";
import type { PersonalData } from "../account";
import { useCatalog } from "../catalog";
import {
  practice,
  practiceChapters,
  practiceGroups,
  type Mode,
  type Question,
} from "../questions";
import { reviewQueue } from "../review";
import { rewards, type Pet } from "../rewards";
import { AccountScope, type SignedIn } from "./AccountScope";
import { LearningEvidence } from "./LearningEvidence";
import PetPanel from "./PetPanel";
import Quiz from "./Quiz";
import { courseTitle, LearningIcon } from "./DashboardVisuals";
import styles from "./learning.module.css";
import dashboard from "./dashboard.module.css";

function PracticeArea({ session }: { session: SignedIn | null }) {
  const { lessons } = useCatalog();
  const questions = useMemo(
    () => lessons.flatMap((lesson) => lesson.questions),
    [lessons],
  );
  const practiceArea = useRef<HTMLElement>(null);
  const courses = useMemo(() => practiceChapters(lessons), [lessons]);
  const [course, setCourse] = useState("");
  const [chapterId, setChapterId] = useState("");
  const chapters = courses.get(course);
  const chapter = chapters?.get(chapterId);
  const topics = useMemo(
    () => (chapter ? practiceGroups(chapter.lessons).get(course) : undefined),
    [chapter, course],
  );
  const [active, setActive] = useState<{
    id?: string;
    mode: Mode;
    questions: Question[];
  } | null>(null);
  const [data, setData] = useState<PersonalData | null>(null);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoadError(false);
    void session.service.personal(session.account).then(
      (result) => {
        if (active) setData(result);
      },
      () => {
        if (active) setLoadError(true);
      },
    );
    return () => {
      active = false;
    };
  }, [session?.account, session?.service, reload]);

  const queue = data ? reviewQueue(questions, data.reviews, Date.now()) : [];
  const progress = data ? rewards(data.reviews, data.reviewSessions) : null;
  function start(mode: Mode, selection: Question[]) {
    setActive({
      id: session?.service.sessionId(session.account),
      mode,
      questions: selection,
    });
  }
  async function change(action: { pet: Pet } | { sharing: boolean }) {
    if (!session) return;
    setBusy(true);
    setActionError("");
    try {
      if ("pet" in action)
        await session.service.selectPet(session.account, action.pet);
      else await session.service.share(session.account, action.sharing);
      setData((current) => current && { ...current, ...action });
    } catch {
      setActionError("לא הצלחנו לשמור את ההגדרה. אפשר לנסות שוב.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section
        className={dashboard.section}
        aria-label="תרגול"
        ref={practiceArea}
        tabIndex={-1}
      >
        {active ? (
          <Quiz
            questions={active.questions}
            pet={data?.pet}
            save={
              session && active.id
                ? async (answers) => {
                    await session.service.save(
                      session.account,
                      active.id!,
                      active.mode,
                      answers,
                    );
                    setReload((value) => value + 1);
                  }
                : undefined
            }
            onExit={() => {
              setActive(null);
              practiceArea.current?.focus();
            }}
          />
        ) : (
          <div className={dashboard.grid}>
            <article className={dashboard.card}>
              <div className={dashboard.cardhead}>
                <span className={dashboard.icon}>
                  <LearningIcon name="shuffle" />
                </span>
                <h3>תרגול מעורב</h3>
              </div>
              <button
                type="button"
                className="button button--secondary"
                disabled={!questions.length}
                onClick={() => start("practice", practice(questions))}
              >
                תרגול אקראי
              </button>
            </article>
            <article className={dashboard.card}>
              <div className={dashboard.cardhead}>
                <span className={dashboard.icon}>
                  <LearningIcon name="book" />
                </span>
                <h3>תרגול ממוקד</h3>
              </div>
              {courses.size > 0 ? (
                <div className={dashboard["topic-groups"]}>
                  <div className={dashboard["topic-filters"]}>
                    <label>
                      מסלול
                      <select
                        value={course}
                        onChange={(event) => {
                          setCourse(event.target.value);
                          setChapterId("");
                        }}
                      >
                        <option value="">בחירת מסלול</option>
                        {[...courses.keys()].map((id) => (
                          <option value={id} key={id}>
                            {courseTitle(id)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      פרק
                      <select
                        value={chapterId}
                        disabled={!chapters}
                        onChange={(event) => setChapterId(event.target.value)}
                      >
                        <option value="">בחירת פרק</option>
                        {[...(chapters ?? [])].map(([id, { title }]) => (
                          <option value={id} key={id}>
                            {title}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {topics && (
                    <>
                      {topics.size > 1 && (
                        <button
                          type="button"
                          className="button button--secondary"
                          onClick={() =>
                            start(
                              "practice",
                              practice(
                                [...topics.values()].flatMap(
                                  (topic) => topic.questions,
                                ),
                              ),
                            )
                          }
                        >
                          תרגול מכל הפרק
                        </button>
                      )}
                      <div aria-label="נושאים לתרגול" role="group">
                        {[...topics].map(
                          ([topicId, { title, questions: topicQuestions }]) => (
                            <button
                              key={topicId}
                              type="button"
                              className={dashboard["topic-button"]}
                              onClick={() =>
                                start("practice", practice(topicQuestions))
                              }
                            >
                              <span>{title}</span>
                              <LearningIcon name="arrow" />
                            </button>
                          ),
                        )}
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <p className={dashboard.muted}>
                  אין שאלות זמינות לתרגול לפי נושא.
                </p>
              )}
            </article>
            {data && (
              <article className={dashboard.card}>
                <div className={dashboard.cardhead}>
                  <span className={dashboard.icon}>
                    <LearningIcon name="repeat" />
                  </span>
                  <h3>חזרה אישית</h3>
                </div>
                {queue.length ? (
                  <button
                    type="button"
                    className="button button--primary"
                    onClick={() => start("review", queue)}
                  >
                    חזרה אישית · {queue.length} שאלות
                  </button>
                ) : (
                  <p className={dashboard.muted}>אין שאלות לחזרה כרגע.</p>
                )}
              </article>
            )}
          </div>
        )}
      </section>
      {!active && data && progress && (
        <PetPanel
          pet={data.pet}
          progress={progress}
          busy={busy}
          select={(pet) => {
            if (pet !== data.pet) void change({ pet });
          }}
        />
      )}
      {!active && session && !data && !loadError && (
        <p role="status">טוענים את נתוני הלמידה…</p>
      )}
      {!active && loadError && (
        <p role="alert">
          טעינת נתוני הלמידה נכשלה.{" "}
          <button
            type="button"
            className="button button--secondary"
            onClick={() => setReload((value) => value + 1)}
          >
            טעינה חוזרת
          </button>
        </p>
      )}
      {!active && data && (
        <>
          <section className={dashboard.section}>
            <h2>הלמידה שלי</h2>
            <LearningEvidence lessons={lessons} evidence={data} />
          </section>
          {(data.role === "student" || data.sharing) && (
            <section className={styles.panel}>
              <h2>שיתוף עם מנטורי הצוות</h2>
              <p>
                השיתוף נותן למנטורים המורשים של Desert Eagles גישה לתוצאות
                השאלונים ומפגשי החזרה, כולל פעילות קודמת. אפשר לבטל אותו כאן בכל
                עת. החיה וההעדפות נשארות פרטיות.
              </p>
              <label>
                <input
                  type="checkbox"
                  checked={data.sharing}
                  disabled={busy}
                  onChange={(event) =>
                    void change({ sharing: event.target.checked })
                  }
                />{" "}
                שיתוף נתוני הלמידה שלי
              </label>
            </section>
          )}
          {actionError && <p role="alert">{actionError}</p>}
        </>
      )}
    </>
  );
}

export default function Dashboard() {
  return (
    <AccountScope>
      {(session) => <PracticeArea session={session} />}
    </AccountScope>
  );
}
