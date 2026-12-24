import type { Answer, Mode } from "./questions";
import type { Reviews } from "./review";
import type { Pet } from "./rewards";
import type { AdminService } from "./admin";

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
  emulator: boolean;
  adminEnabled?: boolean;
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
  teamId: string;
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

export interface JoinRequest {
  uid: string;
  name: string;
  githubId?: string;
}

export interface LearningDataService {
  admin?: AdminService;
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
  joinRequested(account: Account): Promise<boolean>;
  requestJoin(account: Account, displayName: string): Promise<void>;
  cancelJoin(account: Account): Promise<void>;
  joinRequests(account: Account): Promise<JoinRequest[]>;
  approveJoin(account: Account, request: JoinRequest): Promise<void>;
}

export interface LearningService extends LearningDataService {
  observe(listener: (account: Account | null) => void): () => void;
  login(remember: boolean): Promise<void>;
  logout(): Promise<void>;
}
