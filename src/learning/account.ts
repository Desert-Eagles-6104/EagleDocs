import type { Answer, Mode } from "./questions";
import type { Reviews } from "./review";
import type { Pet } from "./rewards";

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  emulator: boolean;
}

export interface Account {
  uid: string;
  name: string;
  photoUrl?: string;
}

export function githubPhotoUrl(
  profiles: readonly { providerId: string; photoURL: string | null }[],
): string | undefined {
  const photo = profiles.find(
    ({ providerId }) => providerId === "github.com",
  )?.photoURL;
  if (!photo) return undefined;
  try {
    const url = new globalThis.URL(photo);
    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      /^avatars\d*\.githubusercontent\.com$/.test(url.hostname)
    ) {
      return url.href;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export type TeamRole = "student" | "mentor";

export interface TeamMembership {
  teamName: string;
  teamNumber: number;
  role: TeamRole;
}

export const desertEagles = {
  id: "desert-eagles-6104",
  teamName: "Desert Eagles",
  teamNumber: 6104,
};

export interface Evidence {
  reviews: Reviews;
  reviewSessions: number;
}

export interface PersonalData extends Evidence {
  role: TeamRole | null;
  sharing: boolean;
  pet: Pet;
}

export interface Student {
  uid: string;
  name: string;
  evidence: Evidence | null;
}

export interface LearningDataService {
  membership(account: Account): Promise<TeamMembership | null>;
  personal(account: Account): Promise<PersonalData>;
  petPreference(account: Account): Promise<Pet>;
  sessionId(account: Account): string;
  save(
    account: Account,
    id: string,
    mode: Mode,
    answers: Answer[],
  ): Promise<void>;
  share(account: Account, enabled: boolean): Promise<void>;
  selectPet(account: Account, pet: Pet): Promise<void>;
  students(account: Account): Promise<Student[]>;
}

export interface LearningService extends LearningDataService {
  observe(listener: (account: Account | null) => void): () => void;
  login(remember: boolean): Promise<void>;
  logout(): Promise<void>;
}
