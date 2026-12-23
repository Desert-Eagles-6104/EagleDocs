const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const { initializeApp, deleteApp } = require("firebase/app");
const {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocFromServer,
  getDocsFromServer,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  where,
} = require("firebase/firestore");

// Use Firebase's emulator-only mock ID tokens. The project and address are local.
const projectId = "demo-eagledocs";
const host = "127.0.0.1";
const port = 8080;
const apps = [];
function context(uid, claims = {}) {
  const app = initializeApp({ projectId }, uid ?? "guest");
  apps.push(app);
  const db = getFirestore(app);
  connectFirestoreEmulator(
    db,
    host,
    port,
    uid ? { mockUserToken: { sub: uid, ...claims } } : {},
  );
  return db;
}

const guest = context();
const student = context("student");
const mentor = context("mentor");
const outsider = context("outsider", { role: "mentor" });
const team = "teams/desert-eagles-6104/members";
const profile = "users/student";
const sharing = `${profile}/sharing/team`;
const question = `${profile}/reviews/java.variables.assignment`;
const receipt = `${profile}/sessions/aaaaaaaaaaaaaaaaaaaa`;
const pet = `${profile}/preferences/pets`;
const read = (db, target) => getDocFromServer(doc(db, target));
const write = (db, target, data) => setDoc(doc(db, target), data);
const list = (db, target) => getDocsFromServer(collection(db, target));
const reviewCount = (db) =>
  getCountFromServer(
    query(collection(db, `${profile}/sessions`), where("mode", "==", "review")),
  );
const denied = (operation) =>
  assert.rejects(operation, { code: "permission-denied" });
const api = `http://${host}:${port}/v1/projects/${projectId}/databases/(default)/documents`;

async function seed(target, fields) {
  const result = await fetch(`${api}/${target}`, {
    method: "PATCH",
    signal: AbortSignal.timeout(5000),
    headers: {
      Authorization: "Bearer owner",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fields: Object.fromEntries(
        Object.entries(fields).map(([key, value]) => [
          key,
          { stringValue: value },
        ]),
      ),
    }),
  });
  assert.ok(result.ok, await result.text());
}

before(async () => {
  const result = await fetch(
    `http://${host}:${port}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    {
      method: "DELETE",
      signal: AbortSignal.timeout(5000),
    },
  ).catch((cause) => {
    throw new Error(
      "Start the local Firestore emulator with firestore.rules first",
      { cause },
    );
  });
  assert.ok(
    result.ok,
    "Start the local Firestore emulator with firestore.rules first",
  );
  await seed(`${team}/student`, { role: "student" });
  await seed(`${team}/mentor`, { role: "mentor" });
  await seed("teams/other/members/outsider", { role: "mentor" });
});
after(async () => {
  await Promise.all(apps.map(deleteApp));
});

test("private evidence is owner-writeable, consent is explicit, and revocation closes mentor reads", async () => {
  await write(student, profile, { displayName: "Learner" });
  await write(student, pet, { pet: "dinosaur" });
  const review = {
    revision: 1,
    correct: 1,
    incorrect: 0,
    streak: 1,
    lastCorrect: true,
    lastReviewed: 1600000000000,
    nextReview: 1600086400000,
    intervalMinutes: 1440,
    checkpointPassed: 1,
    everCorrect: true,
    recordedAt: serverTimestamp(),
  };
  await write(student, question, review);
  await write(student, receipt, {
    mode: "review",
    answered: 5,
    recordedAt: serverTimestamp(),
  });
  await write(student, `${profile}/sessions/bbbbbbbbbbbbbbbbbbbb`, {
    mode: "lesson",
    answered: 3,
    recordedAt: serverTimestamp(),
  });
  assert.equal((await reviewCount(student)).data().count, 1);
  assert.equal((await read(student, question)).data().correct, 1);
  await denied(read(guest, profile));
  await denied(read(guest, question));
  await denied(read(outsider, profile));
  await denied(write(outsider, question, review));
  await denied(write(outsider, sharing, { enabled: true }));
  await denied(
    write(outsider, "users/outsider/sharing/team", {
      enabled: true,
    }),
  );
  await denied(write(student, `${team}/student`, { role: "mentor" }));
  await denied(write(outsider, `${team}/outsider`, { role: "student" }));
  await denied(list(outsider, team));
  await denied(list(mentor, "teams/other/members"));
  assert.equal((await list(mentor, team)).size, 2);
  assert.equal((await read(mentor, sharing)).exists(), false);
  await denied(list(mentor, `${profile}/reviews`));
  await denied(write(student, question, { ...review, nextReview: 0 }));
  await denied(write(student, question, { ...review, extra: true }));
  await denied(
    write(student, receipt, {
      mode: "review",
      answered: 5,
      recordedAt: serverTimestamp(),
    }),
  );
  await denied(write(student, pet, { pet: "unknown" }));
  await denied(
    write(student, sharing, { enabled: true, displayName: "Impostor" }),
  );
  await write(student, sharing, { enabled: true });
  assert.equal((await read(mentor, sharing)).data().enabled, true);
  assert.equal((await list(mentor, `${profile}/reviews`)).size, 1);
  assert.equal((await list(mentor, `${profile}/sessions`)).size, 2);
  assert.equal((await reviewCount(mentor)).data().count, 1);
  await denied(list(guest, `${profile}/reviews`));
  await denied(list(outsider, `${profile}/reviews`));
  await denied(read(mentor, pet));
  await denied(read(mentor, profile));
  await denied(write(mentor, question, review));
  await deleteDoc(doc(student, sharing));
  await denied(read(mentor, question));
  await denied(list(mentor, `${profile}/sessions`));
  await denied(reviewCount(mentor));
  await write(student, sharing, { enabled: true });
  await seed(`${team}/mentor`, { role: "student" });
  await denied(read(mentor, question));
});
