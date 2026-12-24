import type { Account, TeamRole } from "./account";

export interface Team {
  id: string;
  teamName: string;
  teamNumber: number;
}

export interface Assignment {
  teamId: string;
  role: TeamRole;
}

export interface ManagedAccount {
  uid: string;
  name: string;
  email: string;
  lastSignIn: string | null;
  disabled: boolean;
  manager: boolean;
  assignment: Assignment | null;
}

export interface AdminDirectory {
  teams: Team[];
  users: ManagedAccount[];
}

export interface AdminService {
  allowed(account: Account): Promise<boolean>;
  directory(account: Account): Promise<AdminDirectory>;
  createTeam(account: Account, name: string, number: number): Promise<void>;
  assign(
    account: Account,
    uid: string,
    assignment: Assignment | null,
  ): Promise<void>;
  setDisabled(account: Account, uid: string, disabled: boolean): Promise<void>;
}
