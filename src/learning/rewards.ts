import type { Reviews } from "./review";

export const pets = {
  hidden: "הסתרה",
  companion: "פיקסל",
  dinosaur: "טרי",
  aquarium: "בועה",
};

export type Pet = keyof typeof pets;
export type VisiblePet = Exclude<Pet, "hidden">;

export const xpAwards = { firstCorrect: 5, review: 10 };

export const growthStages = [
  { xp: 0, label: "מתחילים" },
  { xp: 25, label: "גדלים" },
  { xp: 75, label: "מתפתחים" },
  { xp: 150, label: "בוגרים" },
];

export function petGrowth(xp: number) {
  const nextIndex = growthStages.findIndex((stage) => xp < stage.xp);
  const level = nextIndex === -1 ? growthStages.length : nextIndex;
  return {
    stage: growthStages[level - 1],
    level,
    next: growthStages[level],
  };
}

export function rewards(reviews: Reviews, reviewSessions: number) {
  const correctQuestions = [...reviews.values()].filter(
    ({ everCorrect }) => everCorrect,
  ).length;
  return {
    xp:
      correctQuestions * xpAwards.firstCorrect +
      reviewSessions * xpAwards.review,
    achievements: [
      {
        id: "first-correct",
        title: "צעד ראשון",
        goal: "ענו נכון על שאלה אחת",
        earned: correctQuestions >= 1,
      },
      {
        id: "five-questions",
        title: "חמש על חמש",
        goal: "ענו נכון על חמש שאלות שונות",
        earned: correctQuestions >= 5,
      },
      {
        id: "first-review",
        title: "סיבוב נוסף",
        goal: "השלימו חזרה אישית ראשונה",
        earned: reviewSessions >= 1,
      },
    ] as const,
  };
}
