import React from "react";
import Link from "@docusaurus/Link";
import type { Evidence } from "../account";
import { summarize } from "../knowledge";
import { learningProgress } from "../progress";
import type { Lesson } from "../questions";
import {
  courseTitle,
  DataTable,
  LearningIcon,
  Metric,
  Status,
} from "./DashboardVisuals";
import styles from "./dashboard.module.css";

const stateLabels = {
  complete: "הושלמה",
  partial: "חלקית",
  unknown: "אין פעילות מתועדת",
  untracked: "ללא בדיקת הבנה",
};

export function LearningEvidence({
  lessons,
  evidence,
}: {
  lessons: Lesson[];
  evidence: Evidence;
}) {
  const { progress, next, completed } = learningProgress(
    lessons,
    evidence.reviews,
  );
  const topics = summarize(
    lessons.flatMap(({ questions }) => questions),
    evidence.reviews,
  );
  const last = Math.max(
    0,
    ...[...evidence.reviews.values()].map(({ lastReviewed }) => lastReviewed),
  );
  return (
    <>
      <div className={styles.metrics}>
        <Metric label="בדיקות הבנה שהושלמו" value={completed} icon="check" />
        <Metric
          label="שאלות שתורגלו"
          value={evidence.reviews.size}
          icon="book"
        />
        <Metric
          label="מפגשי חזרה"
          value={evidence.reviewSessions}
          icon="repeat"
        />
        {last > 0 && (
          <Metric
            label="פעילות אחרונה"
            icon="clock"
            value={new Intl.DateTimeFormat("he", {
              dateStyle: "medium",
              timeZone: "Asia/Jerusalem",
            }).format(last)}
          />
        )}
      </div>
      {next && (
        <div className={styles.next}>
          <span className={styles.icon}>
            <LearningIcon name="book" />
          </span>
          <div>
            <span className={styles.muted}>שיעור מומלץ לפי בדיקות ההבנה</span>
            <Link to={next.url}>{next.title}</Link>
          </div>
        </div>
      )}
      <div className={styles.grid}>
        <section className={styles.card}>
          <h3>התקדמות לפי הכשרה</h3>
          {[...new Set(progress.map(({ lesson }) => lesson.course))].map(
            (course) => {
              const items = progress.filter(
                ({ lesson }) => lesson.course === course,
              );
              const tracked = items.filter(
                ({ state }) => state !== "untracked",
              );
              const passed = tracked.filter(
                ({ state }) => state === "complete",
              ).length;
              const name = courseTitle(course);
              return (
                <div key={course}>
                  <details>
                    <summary>
                      <strong>{name}</strong>{" "}
                      <span className={styles.muted}>
                        {tracked.length
                          ? `${passed} מתוך ${tracked.length} בדיקות`
                          : "אין בדיקות הבנה"}
                      </span>
                    </summary>
                    <DataTable label={name} headings={["שיעור", "בדיקת הבנה"]}>
                      {items.map(({ lesson, state }) => (
                        <tr key={lesson.url}>
                          <td>
                            <Link to={lesson.url}>{lesson.title}</Link>
                          </td>
                          <td>
                            <Status
                              tone={
                                state === "complete"
                                  ? "positive"
                                  : state === "partial"
                                    ? "attention"
                                    : "neutral"
                              }
                            >
                              {stateLabels[state]}
                            </Status>
                          </td>
                        </tr>
                      ))}
                    </DataTable>
                  </details>
                  {tracked.length > 0 && (
                    <progress
                      className={styles.progress}
                      aria-label={`בדיקות שהושלמו בהכשרת ${name}`}
                      value={passed}
                      max={tracked.length}
                    />
                  )}
                </div>
              );
            },
          )}
        </section>
        <section className={styles.card}>
          <h3>ביצועים לפי נושא</h3>
          {topics.length ? (
            <DataTable
              label="ביצועים לפי נושא"
              headings={["נושא", "שאלות", "סיכום תרגול"]}
            >
              {topics.map(({ id, title, label, questions, repeatedMisses }) => (
                <tr key={id}>
                  <td>{title}</td>
                  <td>{questions}</td>
                  <td>
                    <Status
                      tone={
                        repeatedMisses >= 2
                          ? "attention"
                          : label === "תשובות אחרונות טובות"
                            ? "positive"
                            : "neutral"
                      }
                    >
                      {label}
                    </Status>
                  </td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <p className={styles.muted}>
              תוצאות יופיעו כאן אחרי שתענו על שאלות.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
