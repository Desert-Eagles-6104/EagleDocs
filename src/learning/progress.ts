import type { Lesson } from "./questions";
import type { Reviews } from "./review";

export function checkpoint(lesson: Lesson, reviews: Reviews) {
  const required = lesson.questions.filter(
    (question) => question.checkpointVersion !== undefined,
  );
  const passed = required.filter(
    (question) =>
      (reviews.get(question.id)?.checkpointPassed ?? 0) >=
      question.checkpointVersion!,
  ).length;
  if (!required.length) return "untracked";
  if (passed === required.length) return "complete";
  if (required.some(({ id }) => reviews.has(id))) return "partial";
  return "unknown";
}

export function learningProgress(lessons: Lesson[], reviews: Reviews) {
  const progress = lessons
    .filter(({ kind }) => kind === "lesson")
    .map((lesson) => ({
      lesson,
      state: checkpoint(lesson, reviews),
    }));
  return {
    progress,
    completed: progress.filter(({ state }) => state === "complete").length,
    next: (
      progress.find(({ state }) => state === "partial") ??
      progress.find(({ state }) => state === "unknown")
    )?.lesson,
  };
}
