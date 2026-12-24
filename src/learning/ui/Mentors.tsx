/* global window */
import React, { useEffect, useState } from "react";
import type { Evidence, Student } from "../account";
import { useCatalog } from "../catalog";
import { summarize } from "../knowledge";
import { learningProgress } from "../progress";
import type { Lesson } from "../questions";
import { AccountScope, type SignedIn } from "./AccountScope";
import { LearningEvidence } from "./LearningEvidence";
import { JoinRequests } from "./JoinRequests";
import {
  BarChart,
  DataTable,
  LearningIcon,
  Metric,
  Status,
} from "./DashboardVisuals";
import styles from "./dashboard.module.css";

function Group({
  students,
  lessons,
}: {
  students: Student[];
  lessons: Lesson[];
}) {
  const evidence = students
    .map(({ evidence }) => evidence)
    .filter((item): item is Evidence => Boolean(item));
  if (evidence.length < 3)
    return (
      <p>
        תלמידים שמשתפים · {evidence.length}. דוח קבוצתי מוצג החל משלושה משתתפים.
      </p>
    );
  const questions = lessons.flatMap((lesson) => lesson.questions);
  const distribution = new Map<number, number>();
  const gaps = new Map<string, { title: string; students: number }>();
  const misses = questions
    .map((question) => ({
      question,
      count: evidence.filter(({ reviews }) => {
        const record = reviews.get(question.id);
        return (
          record?.revision === question.revision &&
          !record.lastCorrect &&
          record.incorrect > 0
        );
      }).length,
    }))
    .filter(({ count }) => count >= 2);
  for (const activity of evidence) {
    // Students who opted in but never submitted a quiz have no progress evidence.
    if (!activity.reviews.size) continue;
    const { completed } = learningProgress(lessons, activity.reviews);
    distribution.set(completed, (distribution.get(completed) ?? 0) + 1);
    for (const topic of summarize(questions, activity.reviews).filter(
      ({ repeatedMisses }) => repeatedMisses >= 2,
    )) {
      gaps.set(topic.id, {
        title: topic.title,
        students: (gaps.get(topic.id)?.students ?? 0) + 1,
      });
    }
  }
  const activityCount = evidence.filter(
    ({ reviews }) => reviews.size > 0,
  ).length;
  if (activityCount < 3)
    return (
      <p>
        תלמידים שמשתפים · {evidence.length}. דוח קבוצתי דורש פעילות שאלון משלושה
        תלמידים לפחות.
      </p>
    );
  const groupTopics = [...gaps].filter(([, { students }]) => students >= 2);
  return (
    <section className={styles.section}>
      <h2>תמונת מצב קבוצתית</h2>
      <div className={styles.grid}>
        <section className={styles.card}>
          <h3>בדיקות הבנה שהושלמו</h3>
          <p className={styles.muted}>מספר תלמידים לפי מספר בדיקות שהושלמו</p>
          <BarChart
            label="התפלגות בדיקות הבנה"
            rows={[...distribution]
              .sort(([a], [b]) => a - b)
              .map(([completed, count]) => ({
                label: completed === 1 ? "בדיקה אחת" : `${completed} בדיקות`,
                value: count,
              }))}
          />
        </section>
        <section className={styles.card}>
          <h3>נושאים לחזרה בקבוצה</h3>
          {groupTopics.length ? (
            <DataTable
              label="נושאים לחזרה"
              headings={["נושא", "תלמידים עם טעויות חוזרות"]}
            >
              {groupTopics.map(([id, { title, students: count }]) => (
                <tr key={id}>
                  <td>{title}</td>
                  <td>{count}</td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <p className={styles.muted}>
              אין מספיק עדויות לקושי משותף לפי נושא.
            </p>
          )}
        </section>
      </div>
      <section className={`${styles.card} ${styles.detail}`}>
        <h3>שאלות שכדאי לעבור עליהן</h3>
        {misses.length ? (
          <DataTable
            label="שאלות עם טעויות משותפות"
            headings={["שאלה", "תלמידים שטעו לאחרונה"]}
          >
            {misses.map(({ question, count }) => (
              <tr key={question.id}>
                <td>{question.prompt}</td>
                <td>{count}</td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <p className={styles.muted}>אין שאלה עם טעויות אחרונות משותפות.</p>
        )}
      </section>
    </section>
  );
}

function MentorsOnly({ account, service }: SignedIn) {
  const { lessons } = useCatalog();
  const [students, setStudents] = useState<Student[] | null>(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  const [selectedUid, setSelectedUid] = useState("");
  const selected = students?.find(({ uid }) => uid === selectedUid);
  function refresh() {
    setStudents(null);
    setError("");
    setReload((value) => value + 1);
  }
  useEffect(() => {
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  useEffect(() => {
    let active = true;
    void service.students(account).then(
      (result) => {
        if (active) setStudents(result);
      },
      (failure: { code?: string }) => {
        if (active)
          setError(
            failure.code === "permission-denied"
              ? "הגישה דורשת הרשאת מנטור ושיתוף עדכני. אפשר לרענן את הדוח אם ההרשאות השתנו."
              : "לא הצלחנו לטעון את נתוני הצוות. אפשר לנסות שוב.",
          );
      },
    );
    return () => {
      active = false;
    };
  }, [account, service, reload]);

  return (
    <>
      <button
        type="button"
        className="button button--secondary"
        onClick={refresh}
      >
        רענון הדוח
      </button>
      {error && <p role="alert">{error}</p>}
      {!students && !error && (
        <p role="status">בודקים הרשאה וטוענים נתונים משותפים…</p>
      )}
      {students && (
        <>
          <JoinRequests account={account} service={service} onApproved={refresh} />
          <p className={styles.muted}>
            הדוח מתבסס על תשובות שתועדו בשאלונים. ההתקדמות וההצעות לחזרה נגזרות
            מהן. יכולת תכנות מעשית נבדקת בנפרד.
          </p>
          <div className={styles.metrics}>
            <Metric
              label="תלמידים בצוות"
              value={students.length}
              icon="people"
            />
            <Metric
              label="משתפים נתונים"
              value={students.filter(({ evidence }) => evidence).length}
              icon="check"
            />
            <Metric
              label="עם פעילות מתועדת"
              value={
                students.filter(({ evidence }) => evidence?.reviews.size).length
              }
              icon="chart"
            />
          </div>
          <Group students={students} lessons={lessons} />
          <section className={styles.section}>
            <h2>תלמידים</h2>
            {!students.length && <p>עדיין אין תלמידים ברשימת החברים.</p>}
            {students.length > 0 && (
              <div className={styles.card}>
                <DataTable
                  label="תלמידים בצוות"
                  headings={["תלמיד/ה", "שיתוף", "בדיקות שהושלמו", "דוח אישי"]}
                >
                  {students.map(({ uid, name, evidence }) => (
                    <tr key={uid}>
                      <td>
                        <bdi>{name}</bdi>
                      </td>
                      <td>
                        <Status tone={evidence ? "positive" : "neutral"}>
                          {evidence ? "משתף/ת" : "ללא שיתוף"}
                        </Status>
                      </td>
                      <td>
                        {evidence?.reviews.size
                          ? learningProgress(lessons, evidence.reviews)
                              .completed
                          : "—"}
                      </td>
                      <td>
                        {evidence && (
                          <button
                            type="button"
                            className="button button--secondary button--sm"
                            aria-label={`דוח אישי עבור ${name}`}
                            aria-pressed={selectedUid === uid}
                            onClick={() =>
                              setSelectedUid(selectedUid === uid ? "" : uid)
                            }
                          >
                            {selectedUid === uid ? "סגירה" : "פתיחה"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </DataTable>
              </div>
            )}
            {selected?.evidence && (
              <section className={styles.detail}>
                <div className={styles.cardhead}>
                  <span className={styles.icon}>
                    <LearningIcon name="people" />
                  </span>
                  <h3>
                    <bdi>{selected.name}</bdi>
                  </h3>
                </div>
                {selected.evidence.reviews.size ? (
                  <LearningEvidence
                    evidence={selected.evidence}
                    lessons={lessons}
                  />
                ) : (
                  <p>עדיין אין נתוני שאלון זמינים.</p>
                )}
              </section>
            )}
          </section>
        </>
      )}
    </>
  );
}

export default function Mentors() {
  return (
    <AccountScope>
      {(session) =>
        session ? (
          <MentorsOnly {...session} />
        ) : (
          <p>
            לצפייה בנתוני הצוות, התחברו כמנטורים דרך תפריט החשבון בסרגל העליון.
          </p>
        )
      }
    </AccountScope>
  );
}
