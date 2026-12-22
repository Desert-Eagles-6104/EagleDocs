import {
  desertEagles,
  type Account,
  type LearningDataService,
  type PersonalData,
} from "./account";
import type { Question } from "./questions";
import { updateReview, type Review } from "./review";

const demoPhoto = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#116b5e"/><circle cx="42" cy="10" r="20" fill="#168b79"/><path d="M33 14H17v20h16M17 24h12" fill="none" stroke="#eafff7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
)}`;

export function createPreview(questions: Question[], now: number) {
  const profiles = new Map<string, { account: Account; data: PersonalData }>();
  const sessions = new Set<string>();
  let sequence = 0;
  function profile(
    uid: string,
    name: string,
    data: PersonalData,
    photoUrl?: string,
  ) {
    const account: Account = { uid, name, photoUrl };
    profiles.set(uid, { account, data });
    return account;
  }
  function activity(offset: number): PersonalData {
    const reviews = new Map<string, Review>();
    for (const question of questions) {
      if (
        question.topicId === "java.variables" &&
        question.checkpointVersion &&
        (offset < 2 || question.id === "java.variables.assignment")
      ) {
        reviews.set(
          question.id,
          updateReview(
            undefined,
            { question, correct: true },
            now - 3 * 86400000,
          ),
        );
      }
      if (
        offset < 2 &&
        question.topicId === "robot.commands" &&
        question.checkpointVersion
      ) {
        const attempt = { question, correct: false };
        const yesterday = now - 86400000;
        reviews.set(
          question.id,
          updateReview(
            updateReview(undefined, attempt, yesterday),
            attempt,
            yesterday,
          ),
        );
      }
    }
    return {
      reviews,
      role: "student",
      sharing: true,
      reviewSessions: 2,
      pet: "dinosaur",
    };
  }
  const student = profile(
    "preview-student",
    "תלמיד/ת הדגמה",
    activity(0),
    demoPhoto,
  );
  profile("preview-student-2", "תלמיד/ת הדגמה 2", activity(1));
  profile("preview-student-3", "תלמיד/ת הדגמה 3", activity(2));
  profile("preview-student-4", "תלמיד/ת הדגמה ללא שיתוף", {
    ...activity(2),
    sharing: false,
  });
  const mentor = profile("preview-mentor", "מנטור/ית הדגמה", {
    reviews: new Map(),
    role: "mentor",
    sharing: false,
    reviewSessions: 0,
    pet: "hidden",
  });
  function data(account: Account) {
    const entry = profiles.get(account.uid);
    if (!entry) throw new Error("Unknown preview account");
    return entry.data;
  }
  const service: LearningDataService = {
    async membership(account) {
      const { role } = data(account);
      return role
        ? {
            teamName: desertEagles.teamName,
            teamNumber: desertEagles.teamNumber,
            role,
          }
        : null;
    },
    async personal(account) {
      return { ...data(account) };
    },
    async petPreference(account) {
      return data(account).pet;
    },
    sessionId: (account) => `${account.uid}-${++sequence}`,
    async save(account, id, mode, answers) {
      if (sessions.has(id)) return;
      const current = data(account);
      const reviews = new Map(current.reviews);
      for (const answer of answers) {
        const { question } = answer;
        reviews.set(
          question.id,
          updateReview(reviews.get(question.id), answer, Date.now()),
        );
      }
      current.reviews = reviews;
      if (mode === "review") current.reviewSessions++;
      sessions.add(id);
    },
    async share(account, enabled) {
      data(account).sharing = enabled;
    },
    async selectPet(account, pet) {
      data(account).pet = pet;
    },
    async students(account) {
      if (data(account).role !== "mentor")
        throw new Error("Mentor access required");
      return [...profiles.values()]
        .filter(({ data }) => data.role === "student")
        .map(({ account, data }) => ({
          uid: account.uid,
          name: account.name,
          evidence: data.sharing
            ? { reviews: data.reviews, reviewSessions: data.reviewSessions }
            : null,
        }));
    },
  };
  return { service, student, mentor };
}
