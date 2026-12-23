export interface Question {
  id: string;
  lessonId: string;
  topicId: string;
  topicTitle: string;
  subtopicId?: string;
  subtopicTitle?: string;
  revision: number;
  checkpointVersion?: number;
  prompt: string;
  options: { id: string; text: string }[];
  correctOption: string;
  explanation: string;
  code?: { language: string; text: string };
}

export interface Lesson {
  kind: "lesson" | "setup" | "reference" | "overview";
  id: string;
  title: string;
  url: string;
  course: string;
  chapter: { id: string; title: string };
  questions: Question[];
}

export interface Answer {
  question: Question;
  correct: boolean;
}

export type Mode = "lesson" | "practice" | "review";

export function evaluate(question: Question, option: string): Answer {
  if (!question.options.some((candidate) => candidate.id === option)) {
    throw new Error(`Unknown option for ${question.id}`);
  }
  return { question, correct: option === question.correctOption };
}

export function practice(
  questions: Question[],
  topic?: string,
  random = Math.random,
): Question[] {
  return shuffled(
    questions.filter((question) => !topic || question.topicId === topic),
    random,
  ).slice(0, 8);
}

export function lessonQuestions(questions: Question[], random = Math.random) {
  const checkpoint = questions.filter(
    ({ checkpointVersion }) => checkpointVersion !== undefined,
  );
  const extra = questions.filter(
    ({ checkpointVersion }) => checkpointVersion === undefined,
  );
  return [
    ...checkpoint,
    ...shuffled(extra, random).slice(0, 10 - checkpoint.length),
  ];
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const order = [...items];
  for (let i = order.length - 1; i > 0; i--) {
    const pick = Math.floor(random() * (i + 1));
    [order[pick], order[i]] = [order[i], order[pick]];
  }
  return order;
}

export function arrangeQuestions(
  questions: Question[],
  random = Math.random,
): Question[] {
  return shuffled(questions, random).map((question) => ({
    ...question,
    options: shuffled(question.options, random),
  }));
}

export function practiceGroups(lessons: Lesson[]) {
  const groups = new Map<
    string,
    Map<string, { title: string; questions: Question[] }>
  >();
  for (const lesson of lessons) {
    for (const question of lesson.questions) {
      if (!groups.has(lesson.course)) groups.set(lesson.course, new Map());
      const topics = groups.get(lesson.course)!;
      if (!topics.has(question.topicId)) {
        topics.set(question.topicId, {
          title: question.topicTitle,
          questions: [],
        });
      }
      topics.get(question.topicId)!.questions.push(question);
    }
  }
  return groups;
}

export function practiceChapters(lessons: Lesson[]) {
  const courses = new Map<
    string,
    Map<string, { title: string; lessons: Lesson[] }>
  >();
  for (const lesson of lessons) {
    if (!lesson.questions.length) continue;
    if (!courses.has(lesson.course)) courses.set(lesson.course, new Map());
    const chapters = courses.get(lesson.course)!;
    const { id, title } = lesson.chapter;
    if (!chapters.has(id)) chapters.set(id, { title, lessons: [] });
    chapters.get(id)!.lessons.push(lesson);
  }
  return courses;
}
