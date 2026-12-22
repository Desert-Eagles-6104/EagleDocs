import type { Question } from "./questions";
import type { Review, Reviews } from "./review";

export function summarize(questions: Question[], reviews: Reviews) {
  const groups = new Map<string, { title: string; evidence: Review[] }>();
  function add(id: string, title: string, evidence: Review) {
    if (!groups.has(id)) groups.set(id, { title, evidence: [] });
    groups.get(id)!.evidence.push(evidence);
  }
  for (const question of questions) {
    const evidence = reviews.get(question.id);
    if (!evidence || evidence.revision !== question.revision) continue;
    add(question.topicId, question.topicTitle, evidence);
    if (question.subtopicId) {
      add(
        `${question.topicId}/${question.subtopicId}`,
        `${question.topicTitle} › ${question.subtopicTitle}`,
        evidence,
      );
    }
  }
  return [...groups].map(([id, { title, evidence }]) => {
    const recentCorrect = evidence.filter(
      ({ lastCorrect }) => lastCorrect,
    ).length;
    const repeatedMisses = evidence.filter(
      ({ lastCorrect, incorrect }) => !lastCorrect && incorrect >= 2,
    ).length;
    let label = "אין מספיק נתונים";
    if (repeatedMisses >= 2) label = "כדאי לחזור על הנושא";
    else if (evidence.length >= 2 && recentCorrect === evidence.length)
      label = "תשובות אחרונות טובות";
    return { id, title, label, questions: evidence.length, repeatedMisses };
  });
}
