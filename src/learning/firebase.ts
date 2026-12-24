import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocFromServer,
  getDocsFromServer,
  initializeFirestore,
  memoryLocalCache,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import {
  desertEagles,
  type Account,
  type Evidence,
  type FirebaseConfig,
  type LearningService,
  type TeamMembership,
} from "./account";
import { connectAuth } from "./firebaseAuth";
import { createAdminClient } from "./adminClient";
import { createReadCache } from "./readCache";
import { updateReview, type Review } from "./review";
import { pets, type Pet } from "./rewards";

let service: LearningService | undefined;

function personalCache(uid: string) {
  const maxAge = 60_000;
  return {
    uid,
    membership: createReadCache<TeamMembership | null>(30_000),
    evidence: createReadCache<Evidence>(maxAge),
    pet: createReadCache<Pet>(maxAge),
    sharing: createReadCache<boolean>(maxAge),
    profile: createReadCache<void>(maxAge),
  };
}

export function connect(config: FirebaseConfig): LearningService {
  if (service) return service;
  const { auth, ...accountAccess } = connectAuth(config);
  const db = initializeFirestore(auth.app, { localCache: memoryLocalCache() });
  if (config.emulator) {
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }

  const user = (uid: string) => doc(db, "users", uid);
  const consent = (uid: string) => doc(user(uid), "sharing", "team");
  const preference = (uid: string) => doc(user(uid), "preferences", "pets");
  const sessions = (uid: string) => collection(user(uid), "sessions");
  const reviews = (uid: string) => collection(user(uid), "reviews");
  const members = (team: string) => collection(db, "teams", team, "members");
  const requests = collection(db, "teams", desertEagles.id, "joinRequests");
  let cache: ReturnType<typeof personalCache> | undefined;
  accountAccess.observe((account) => {
    if (cache?.uid !== account?.uid) cache = undefined;
  });
  const name = (account: Account) =>
    account.name.trim().slice(0, 100) || "חבר/ת EagleDocs";

  function assertAccount(account: Account) {
    if (auth.currentUser?.uid !== account.uid)
      throw new Error("Learning account changed");
  }

  function readsFor(account: Account) {
    assertAccount(account);
    if (cache?.uid !== account.uid) cache = personalCache(account.uid);
    return cache;
  }

  async function read<T>(
    account: Account,
    select: (
      current: ReturnType<typeof personalCache>,
    ) => ReturnType<typeof createReadCache<T>>,
    load: () => Promise<T>,
  ): Promise<T> {
    const current = readsFor(account);
    const result = await select(current).read(load);
    if (readsFor(account) !== current)
      throw new Error("Learning account changed");
    return result;
  }

  function membership(account: Account): Promise<TeamMembership | null> {
    return read(
      account,
      (current) => current.membership,
      async () => {
        const assignment = await getDocFromServer(
          doc(db, "teamAssignments", account.uid),
        );
        const teamId = assignment.data()?.teamId ?? desertEagles.id;
        const member = await getDocFromServer(
          doc(members(teamId), account.uid),
        );
        const role = member.data()?.role;
        if (role !== "student" && role !== "mentor") return null;
        if (teamId === desertEagles.id)
          return {
            teamId,
            teamName: desertEagles.teamName,
            teamNumber: desertEagles.teamNumber,
            role,
          };
        const team = (await getDocFromServer(doc(db, "teams", teamId))).data();
        if (
          !team ||
          typeof team.displayName !== "string" ||
          typeof team.teamNumber !== "number"
        )
          throw new Error("Team details unavailable");
        return {
          teamId,
          teamName: team.displayName,
          teamNumber: team.teamNumber,
          role,
        };
      },
    );
  }

  async function evidence(uid: string) {
    const [questionDocs, reviewSessions] = await Promise.all([
      getDocsFromServer(reviews(uid)),
      getCountFromServer(query(sessions(uid), where("mode", "==", "review"))),
    ]);
    return {
      reviews: new Map(
        questionDocs.docs.map((snapshot) => [
          snapshot.id,
          snapshot.data() as Review,
        ]),
      ),
      reviewSessions: reviewSessions.data().count,
    };
  }

  function petPreference(account: Account): Promise<Pet> {
    return read(
      account,
      (current) => current.pet,
      async () => {
        const snapshot = await getDocFromServer(preference(account.uid));
        const pet = snapshot.data()?.pet;
        return typeof pet === "string" && Object.hasOwn(pets, pet)
          ? (pet as Pet)
          : "hidden";
      },
    );
  }

  function ensureProfile(account: Account): Promise<void> {
    return read(
      account,
      (current) => current.profile,
      async () => {
        const profile = await getDocFromServer(user(account.uid));
        assertAccount(account);
        const displayName = name(account);
        if (profile.data()?.displayName !== displayName) {
          await setDoc(user(account.uid), { displayName });
        }
      },
    );
  }

  service = {
    ...accountAccess,
    admin: config.adminEnabled ? createAdminClient(auth) : undefined,
    membership,
    petPreference,
    async personal(account) {
      const [activity, team, sharing, pet] = await Promise.all([
        read(
          account,
          (current) => current.evidence,
          () => evidence(account.uid),
        ),
        membership(account),
        read(
          account,
          (current) => current.sharing,
          async () =>
            (await getDocFromServer(consent(account.uid))).data()?.enabled ===
            true,
        ),
        petPreference(account),
        ensureProfile(account),
      ]);
      assertAccount(account);
      return {
        ...activity,
        role: team?.role ?? null,
        sharing,
        pet,
      };
    },
    sessionId(account) {
      assertAccount(account);
      return doc(sessions(account.uid)).id;
    },
    async save(account, id, mode, answers) {
      const current = readsFor(account);
      const receipt = doc(sessions(account.uid), id);
      const records = answers.map(({ question }) =>
        doc(reviews(account.uid), question.id),
      );
      const now = Date.now();
      await runTransaction(db, async (transaction) => {
        assertAccount(account);
        const [saved, ...previous] = await Promise.all([
          transaction.get(receipt),
          ...records.map((record) => transaction.get(record)),
        ]);
        assertAccount(account);
        if (saved.exists()) return;
        answers.forEach((answer, i) => {
          const old = previous[i].data() as Review | undefined;
          const next = updateReview(old, answer, now);
          if (next !== old)
            transaction.set(records[i], {
              ...next,
              recordedAt: serverTimestamp(),
            });
        });
        transaction.set(receipt, {
          mode,
          answered: answers.length,
          recordedAt: serverTimestamp(),
        });
      });
      current.evidence.invalidate();
    },
    async share(account, enabled) {
      const current = readsFor(account);
      if (enabled) await setDoc(consent(account.uid), { enabled: true });
      else await deleteDoc(consent(account.uid));
      current.sharing.set(enabled);
    },
    async selectPet(account, pet) {
      const current = readsFor(account);
      await setDoc(preference(account.uid), { pet });
      current.pet.set(pet);
    },
    async joinRequested(account) {
      const current = readsFor(account);
      const snapshot = await getDocFromServer(doc(requests, account.uid));
      assertAccount(account);
      // Check membership again the next time a pending applicant opens the menu.
      if (snapshot.exists()) current.membership.invalidate();
      return snapshot.exists();
    },
    async requestJoin(account, displayName) {
      const current = readsFor(account);
      const githubId = auth.currentUser?.providerData.find(
        (provider) => provider.providerId === "github.com",
      )?.uid;
      if (!githubId) throw new Error("GitHub account required");
      await setDoc(doc(requests, account.uid), {
        displayName: displayName.trim(),
        githubId,
        requestedAt: serverTimestamp(),
      });
      current.membership.invalidate();
    },
    async cancelJoin(account) {
      assertAccount(account);
      await deleteDoc(doc(requests, account.uid));
    },
    async joinRequests(account) {
      assertAccount(account);
      if ((await membership(account))?.teamId !== desertEagles.id) return [];
      const snapshot = await getDocsFromServer(requests);
      assertAccount(account);
      return snapshot.docs.map((item) => ({
        uid: item.id,
        name: item.data().displayName as string,
        githubId: item.data().githubId as string,
      }));
    },
    async approveJoin(account, request) {
      assertAccount(account);
      const pending = doc(requests, request.uid);
      await runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(pending);
        assertAccount(account);
        const latest = snapshot.data();
        if (
          latest?.displayName !== request.name ||
          latest.githubId !== request.githubId
        ) {
          throw new Error("Join request changed");
        }
        transaction.set(doc(members(desertEagles.id), request.uid), {
          role: "student",
          displayName: request.name,
        });
        transaction.delete(pending);
      });
    },
    async students(account) {
      assertAccount(account);
      const current = await membership(account);
      if (!current || current.role !== "mentor")
        throw Object.assign(new Error("Mentor access required"), {
          code: "permission-denied",
        });
      const roster = await getDocsFromServer(
        query(members(current.teamId), where("role", "==", "student")),
      );
      const students = await Promise.all(
        roster.docs.map(async (member) => {
          const name = String(member.data().displayName || member.id);
          const sharing = await getDocFromServer(consent(member.id));
          if (sharing.data()?.enabled !== true)
            return { uid: member.id, name, evidence: null };
          // The rules recheck consent for these reads, including revocation during loading.
          return {
            uid: member.id,
            name,
            evidence: await evidence(member.id),
          };
        }),
      );
      assertAccount(account);
      return students;
    },
  };
  return service;
}
