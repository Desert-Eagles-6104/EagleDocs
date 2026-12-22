import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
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
  type FirebaseConfig,
  type LearningService,
  type TeamMembership,
} from "./account";
import { connectAuth } from "./firebaseAuth";
import { updateReview, type Review } from "./review";
import { pets, type Pet } from "./rewards";

let service: LearningService | undefined;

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
  const members = collection(db, "teams", desertEagles.id, "members");
  const pendingMembership = new Map<string, Promise<TeamMembership | null>>();
  const name = (account: Account) =>
    account.name.trim().slice(0, 100) || "חבר/ת EagleDocs";

  function assertAccount(account: Account) {
    if (auth.currentUser?.uid !== account.uid)
      throw new Error("Learning account changed");
  }

  async function membership(account: Account): Promise<TeamMembership | null> {
    assertAccount(account);
    const existing = pendingMembership.get(account.uid);
    if (existing) return existing;
    const result = getDocFromServer(doc(members, account.uid))
      .then((member) => {
        assertAccount(account);
        const role = member.data()?.role;
        return role === "student" || role === "mentor"
          ? {
              teamName: desertEagles.teamName,
              teamNumber: desertEagles.teamNumber,
              role,
            }
          : null;
      })
      .finally(() => pendingMembership.delete(account.uid));
    pendingMembership.set(account.uid, result);
    return result;
  }

  async function evidence(uid: string) {
    const [questionDocs, reviewSessions] = await Promise.all([
      getDocsFromServer(reviews(uid)),
      getDocsFromServer(query(sessions(uid), where("mode", "==", "review"))),
    ]);
    return {
      reviews: new Map(
        questionDocs.docs.map((snapshot) => [
          snapshot.id,
          snapshot.data() as Review,
        ]),
      ),
      reviewSessions: reviewSessions.size,
    };
  }

  async function petPreference(account: Account): Promise<Pet> {
    assertAccount(account);
    const doc = await getDocFromServer(preference(account.uid));
    assertAccount(account);
    const pet = doc.data()?.pet;
    return typeof pet === "string" && Object.hasOwn(pets, pet)
      ? (pet as Pet)
      : "hidden";
  }

  service = {
    ...accountAccess,
    membership,
    petPreference,
    async personal(account) {
      assertAccount(account);
      const [activity, team, sharing, pet, profile] = await Promise.all([
        evidence(account.uid),
        membership(account),
        getDocFromServer(consent(account.uid)),
        petPreference(account),
        getDocFromServer(user(account.uid)),
      ]);
      assertAccount(account);
      if (profile.data()?.displayName !== name(account)) {
        await setDoc(user(account.uid), { displayName: name(account) });
      }
      return {
        ...activity,
        role: team?.role ?? null,
        sharing: sharing.data()?.enabled === true,
        pet,
      };
    },
    sessionId(account) {
      assertAccount(account);
      return doc(sessions(account.uid)).id;
    },
    async save(account, id, mode, answers) {
      assertAccount(account);
      const receipt = doc(sessions(account.uid), id);
      const records = answers.map(({ question }) =>
        doc(reviews(account.uid), question.id),
      );
      const now = Date.now();
      await runTransaction(db, async (transaction) => {
        assertAccount(account);
        if ((await transaction.get(receipt)).exists()) return;
        const previous = await Promise.all(
          records.map((record) => transaction.get(record)),
        );
        assertAccount(account);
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
    },
    async share(account, enabled) {
      assertAccount(account);
      if (enabled) await setDoc(consent(account.uid), { enabled: true });
      else await deleteDoc(consent(account.uid));
    },
    async selectPet(account, pet) {
      assertAccount(account);
      await setDoc(preference(account.uid), { pet });
    },
    async students(account) {
      assertAccount(account);
      const roster = await getDocsFromServer(
        query(members, where("role", "==", "student")),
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
