/* global fetch */
import type { Auth, User } from "firebase/auth";
import type { Account } from "./account";
import type { AdminDirectory, AdminService } from "./admin";
import { createReadCache } from "./readCache";

export function createAdminClient(auth: Auth): AdminService {
  let accessUser: User | null = null;
  let access = createReadCache<boolean>(60_000);

  async function request(account: Account, path: string, body?: object) {
    const user = auth.currentUser;
    if (!user || user.uid !== account.uid) throw new Error("Account changed");
    const token = await user.getIdToken();
    if (auth.currentUser !== user) throw new Error("Account changed");
    const response = await fetch(`/docs/admin-api/${path}`, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body && { "Content-Type": "application/json" }),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    if (auth.currentUser !== user) throw new Error("Account changed");
    return response;
  }

  async function write(account: Account, path: string, body: object) {
    const result = await request(account, path, body);
    if (!result.ok) throw new Error(String(result.status));
  }

  return {
    async allowed(account) {
      const user = auth.currentUser;
      if (!user || user.uid !== account.uid) return false;
      if (accessUser !== user) {
        accessUser = user;
        access = createReadCache<boolean>(60_000);
      }
      return access.read(async () => {
        const result = await request(account, "access");
        return result.ok && (await result.json()).allowed === true;
      });
    },
    async directory(account) {
      const result = await request(account, "directory");
      if (!result.ok) throw new Error(String(result.status));
      return (await result.json()) as AdminDirectory;
    },
    createTeam: (account, name, number) =>
      write(account, "teams", { name, number }),
    assign: (account, uid, assignment) =>
      write(account, "assignment", { uid, assignment }),
    setDisabled: (account, uid, disabled) =>
      write(account, "status", { uid, disabled }),
  };
}
