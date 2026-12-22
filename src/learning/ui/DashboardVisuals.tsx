import React, { type ReactNode } from "react";
import styles from "./dashboard.module.css";

const courses: Record<string, string> = { java: "Java", robot: "תכנות רובוט" };
export const courseTitle = (course: string) => courses[course] ?? course;

const icons = {
  arrow: "M20 12H4 M11 5l-7 7 7 7",
  book: "M4 5h6a2 2 0 0 1 2 2v13a3 3 0 0 0-3-2H4z M20 5h-6a2 2 0 0 0-2 2v13a3 3 0 0 1 3-2h5z",
  chart: "M4 5v15h16 M8 16v-4 M12 16V8 M16 16v-6",
  check: "M9 12l2 2 4-5 M12 3l8 4v5c0 4-4 7-8 9-4-2-8-5-8-9V7z",
  repeat:
    "M19 8A8 8 0 0 0 5 7l-2 3 M3 5v5h5 M5 16a8 8 0 0 0 14 1l2-3 M21 19v-5h-5",
  clock: "M12 7v5l3 2 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  people:
    "M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M21 21v-2a4 4 0 0 0-3-4 M13 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z M17 4a3.5 3.5 0 0 1 0 7",
  shuffle:
    "M3 7h3c5 0 6 10 12 10h3 M17 13l4 4-4 4 M3 17h3c2 0 3-1 4-3 M14 9c1-1 2-2 4-2h3 M17 3l4 4-4 4",
  spark:
    "M12 2l2.5 6.5L21 11l-6.5 2.5L12 20l-2.5-6.5L3 11l6.5-2.5z M20 15v6 M17 18h6",
  trophy:
    "M7 4h10v6a5 5 0 0 1-10 0z M7 6H3v2a4 4 0 0 0 4 4 M17 6h4v2a4 4 0 0 1-4 4 M12 15v5 M8 20h8",
  medal:
    "M8 11 5 3h4l3 6m4 2 3-8h-4l-3 6 M12 9a6 6 0 1 0 0 12 6 6 0 0 0 0-12z M12 12v5m-2-3 2-2",
  flag: "M5 21V4m0 1c5-5 9 5 14 0v10c-5 5-9-5-14 0",
};

export function LearningIcon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}

export function DashboardHeading({
  title,
  icon,
}: {
  title: string;
  icon: keyof typeof icons;
}) {
  return (
    <header className={styles.hero}>
      <span className={styles.emblem}>
        <LearningIcon name={icon} />
      </span>
      <h1>{title}</h1>
    </header>
  );
}

export function Metric({
  label,
  value,
  icon,
}: {
  label: string;
  value: ReactNode;
  icon: keyof typeof icons;
}) {
  return (
    <div className={styles.metric}>
      <span className={styles.icon}>
        <LearningIcon name={icon} />
      </span>
      <div>
        <span className={styles.caption}>{label}</span>
        <strong>{value}</strong>
      </div>
    </div>
  );
}

export function Status({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "positive" | "attention";
}) {
  return <span className={`${styles.status} ${styles[tone]}`}>{children}</span>;
}

export function DataTable({
  label,
  headings,
  children,
}: {
  label: string;
  headings: string[];
  children: ReactNode;
}) {
  return (
    <div className={styles.scrollbox}>
      <table className={styles.table} aria-label={label}>
        <thead>
          <tr>
            {headings.map((heading) => (
              <th key={heading} scope="col">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function BarChart({
  label,
  rows,
}: {
  label: string;
  rows: { label: string; value: number }[];
}) {
  const max = Math.max(1, ...rows.map(({ value }) => value));
  return (
    <ul className={styles.chart} aria-label={label}>
      {rows.map((row) => (
        <li key={row.label}>
          <span>{row.label}</span>
          <span className={styles.track} aria-hidden="true">
            <span style={{ inlineSize: `${(100 * row.value) / max}%` }} />
          </span>
          <strong>{row.value}</strong>
        </li>
      ))}
    </ul>
  );
}
