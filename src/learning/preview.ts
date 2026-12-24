import {
  desertEagles,
  type Account,
  type JoinRequest,
  type LearningDataService,
  type PersonalData,
} from "./account";
import type { Team } from "./admin";
import type { Question } from "./questions";
import { updateReview, type Review } from "./review";

const demoPhoto = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#116b5e"/><circle cx="42" cy="10" r="20" fill="#168b79"/><path d="M33 14H17v20h16M17 24h12" fill="none" stroke="#eafff7" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
)}`;

export function createPreview(questions: Question[], now: number) {
  const profiles = new Map<
    string,
    {
      account: Account;
      data: PersonalData;
      teamId: string | null;
      disabled: boolean;
    }
  >();
  const teams = new Map<string, Team>([[desertEagles.id, desertEagles]]);
  const sessions = new Set<string>();
  const requests = new Map<string, JoinRequest>();
  let sequence = 0;
  function profile(
    uid: string,
    name: string,
    data: PersonalData,
    photoUrl?: string,
  ) {
    const account: Account = { uid, name, photoUrl };
    profiles.set(uid, {
      account,
      data,
      teamId: data.role ? desertEagles.id : null,
      disabled: false,
    });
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
  const applicant = profile("preview-applicant", "חשבון הדגמה ללא קבוצה", {
    reviews: new Map(),
    role: null,
    sharing: false,
    reviewSessions: 0,
    pet: "hidden",
  });
  const manager = profile("preview-admin", "מנהל/ת האתר בהדגמה", {
    reviews: new Map(),
    role: null,
    sharing: false,
    reviewSessions: 0,
    pet: "hidden",
  });
  function requireManager(account: Account) {
    if (account.uid !== manager.uid) throw new Error("403");
  }
  function data(account: Account) {
    const entry = profiles.get(account.uid);
    if (!entry || entry.disabled)
      throw new Error("Preview account unavailable");
    return entry.data;
  }
  const service: LearningDataService = {
    admin: {
      async allowed(account) {
        return account.uid === manager.uid;
      },
      async directory(account) {
        requireManager(account);
        return {
          teams: [...teams.values()],
          users: [...profiles.values()].map(
            ({ account: user, data, teamId, disabled }) => ({
              uid: user.uid,
              name: user.name,
              email: `${user.uid}@example.test`,
              lastSignIn: new Date(now).toISOString(),
              disabled,
              manager: user.uid === manager.uid,
              assignment:
                teamId && data.role ? { teamId, role: data.role } : null,
            }),
          ),
        };
      },
      async createTeam(account, name, number) {
        requireManager(account);
        if (
          !name.trim() ||
          name.trim().length > 100 ||
          !Number.isSafeInteger(number) ||
          number < 1 ||
          number > 999999
        )
          throw new Error("400");
        if ([...teams.values()].some((team) => team.teamNumber === number))
          throw new Error("409");
        const id = `team-${number}`;
        teams.set(id, { id, teamName: name.trim(), teamNumber: number });
      },
      async assign(account, uid, assignment) {
        requireManager(account);
        const target = profiles.get(uid);
        if (!target || (assignment && !teams.has(assignment.teamId)))
          throw new Error("400");
        if (
          target.teamId !== assignment?.teamId ||
          target.data.role !== assignment?.role
        )
          target.data.sharing = false;
        target.teamId = assignment?.teamId ?? null;
        target.data.role = assignment?.role ?? null;
        requests.delete(uid);
      },
      async setDisabled(account, uid, disabled) {
        requireManager(account);
        const target = profiles.get(uid);
        if (!target || uid === manager.uid) throw new Error("400");
        target.disabled = disabled;
        if (disabled) {
          target.data.sharing = false;
          requests.delete(uid);
        }
      },
    },
    async membership(account) {
      const { role } = data(account);
      const team = teams.get(profiles.get(account.uid)?.teamId ?? "");
      return role && team
        ? {
            teamId: team.id,
            teamName: team.teamName,
            teamNumber: team.teamNumber,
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
    async joinRequested(account) {
      return requests.has(account.uid);
    },
    async requestJoin(account, displayName) {
      if (data(account).role || requests.has(account.uid))
        throw new Error("Account already joined or applied");
      requests.set(account.uid, { uid: account.uid, name: displayName.trim() });
    },
    async cancelJoin(account) {
      requests.delete(account.uid);
    },
    async joinRequests(account) {
      if (data(account).role !== "mentor")
        throw new Error("Mentor access required");
      return profiles.get(account.uid)?.teamId === desertEagles.id
        ? [...requests.values()].filter(
            ({ uid }) => !profiles.get(uid)?.disabled,
          )
        : [];
    },
    async approveJoin(account, request) {
      const entry = profiles.get(request.uid);
      if (
        data(account).role !== "mentor" ||
        profiles.get(account.uid)?.teamId !== desertEagles.id ||
        !entry ||
        entry.disabled ||
        entry.data.role ||
        requests.get(request.uid)?.name !== request.name
      )
        throw new Error("Join request cannot be approved");
      entry.data.role = "student";
      entry.teamId = desertEagles.id;
      entry.account.name = request.name;
      requests.delete(request.uid);
    },
    async students(account) {
      if (data(account).role !== "mentor")
        throw new Error("Mentor access required");
      return [...profiles.values()]
        .filter(
          ({ data, teamId, disabled }) =>
            !disabled &&
            data.role === "student" &&
            teamId === profiles.get(account.uid)?.teamId,
        )
        .map(({ account, data }) => ({
          uid: account.uid,
          name: account.name,
          evidence: data.sharing
            ? { reviews: data.reviews, reviewSessions: data.reviewSessions }
            : null,
        }));
    },
  };
  const availableAccounts = () =>
    [...profiles.values()]
      .filter(({ disabled }) => !disabled)
      .map(({ account }) => account);
  return { service, student, mentor, applicant, manager, availableAccounts };
}
