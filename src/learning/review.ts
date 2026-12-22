import type { Answer, Question } from "./questions";

export interface Review {
  revision: number;
  correct: number;
  incorrect: number;
  streak: number;
  lastCorrect: boolean;
  lastReviewed: number;
  nextReview: number;
  intervalMinutes: number;
  checkpointPassed: number;
  everCorrect: boolean;
}

export type Reviews = ReadonlyMap<string, Review>;

export function updateReview(
  previous: Review | undefined,
  { question, correct }: Answer,
  now: number,
): Review {
  // A stale tab may finish a quiz after the catalog was updated.
  if (previous && previous.revision > question.revision) return previous;
  const current =
    previous?.revision === question.revision ? previous : undefined;
  const streak = correct ? (current?.streak ?? 0) + 1 : 0;
  const intervals = [1440, 4320, 10080, 20160, 43200, 86400];
  const intervalMinutes = correct
    ? intervals[Math.min(streak, intervals.length) - 1]
    : 15;
  const lastReviewed = Math.max(now, previous?.lastReviewed ?? 0);
  return {
    revision: question.revision,
    correct: (current?.correct ?? 0) + Number(correct),
    incorrect: (current?.incorrect ?? 0) + Number(!correct),
    streak,
    lastCorrect: correct,
    lastReviewed,
    nextReview: lastReviewed + intervalMinutes * 60000,
    intervalMinutes,
    checkpointPassed: Math.max(
      previous?.checkpointPassed ?? 0,
      correct ? (question.checkpointVersion ?? 0) : 0,
    ),
    everCorrect: correct || (previous?.everCorrect ?? false),
  };
}

export function reviewQueue(
  questions: Question[],
  reviews: Reviews,
  now: number,
): Question[] {
  const exposed = new Set(
    questions
      .filter(({ id }) => reviews.has(id))
      .map(({ lessonId }) => lessonId),
  );
  return questions
    .filter(({ lessonId }) => exposed.has(lessonId))
    .map((question) => {
      const review = reviews.get(question.id);
      return {
        question,
        current: review?.revision === question.revision ? review : undefined,
      };
    })
    .filter(({ current }) => !current || current.nextReview <= now)
    .sort((a, b) => {
      const priority = (review?: Review) =>
        review ? Number(review.lastCorrect) : 2;
      return (
        priority(a.current) - priority(b.current) ||
        (a.current?.nextReview ?? 0) - (b.current?.nextReview ?? 0) ||
        a.question.id.localeCompare(b.question.id)
      );
    })
    .slice(0, 8)
    .map(({ question }) => question);
}
