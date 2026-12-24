const assert = require("node:assert/strict");
const { once } = require("node:events");
const { test } = require("node:test");
const {
  initializeApp: initializeAdmin,
  deleteApp: deleteAdmin,
} = require("firebase-admin/app");
const { getAuth: getAdminAuth } = require("firebase-admin/auth");
const { getFirestore: getAdminDb } = require("firebase-admin/firestore");
const { initializeApp, deleteApp } = require("firebase/app");
const {
  getAuth,
  connectAuthEmulator,
  signInWithEmailAndPassword,
  signOut,
} = require("firebase/auth");
const { createAdminServer } = require("../learning/admin-server.cjs");

test("admin can list, move, promote, disable and restore emulator accounts", async (t) => {
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, "127.0.0.1:9099");
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, "127.0.0.1:8080");
  const projectId = "demo-eagledocs";
  const app = initializeAdmin({ projectId });
  const auth = getAdminAuth(app);
  const db = getAdminDb(app);
  const stamp = String(Date.now());
  const password = "local-demo-password";
  const manager = await auth.createUser({
    email: `manager-${stamp}@example.test`,
    password,
  });
  const student = await auth.createUser({
    email: `student-${stamp}@example.test`,
    password,
  });
  const teamNumber = 9604;
  const teamId = `team-${teamNumber}`;
  const old = db.doc(`teams/desert-eagles-6104/members/${student.uid}`);
  const share = db.doc(`users/${student.uid}/sharing/team`);
  const clientApps = [];
  const server = createAdminServer({
    auth,
    db,
    managers: new Set([manager.uid]),
  });
  t.after(async () => {
    server.close();
    await Promise.all(clientApps.map(deleteApp));
    await deleteAdmin(app);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  await old.set({ role: "student", displayName: "Demo Student" });
  await share.set({ enabled: true });

  async function login(user) {
    const client = initializeApp({ projectId, apiKey: "demo-key" }, user.uid);
    clientApps.push(client);
    const clientAuth = getAuth(client);
    connectAuthEmulator(clientAuth, "http://127.0.0.1:9099", {
      disableWarnings: true,
    });
    await signInWithEmailAndPassword(clientAuth, user.email, password);
    return clientAuth;
  }
  async function request(client, path, data) {
    const token = await client?.currentUser?.getIdToken();
    return fetch(
      `http://127.0.0.1:${server.address().port}/docs/admin-api/${path}`,
      {
        method: data ? "POST" : "GET",
        headers: {
          ...(token && { Authorization: `Bearer ${token}` }),
          ...(data && { "Content-Type": "application/json" }),
        },
        body: data ? JSON.stringify(data) : undefined,
      },
    );
  }
  const adminClient = await login(manager);
  const studentClient = await login(student);
  assert.equal((await request(null, "directory")).status, 401);
  assert.equal((await request(studentClient, "directory")).status, 403);
  const initial = await (await request(adminClient, "directory")).json();
  assert.equal(
    initial.users.find(({ uid }) => uid === manager.uid).assignment,
    null,
  );
  assert.equal(
    initial.users.find(({ uid }) => uid === student.uid).assignment.role,
    "student",
  );
  assert.equal(
    (
      await request(adminClient, "teams", {
        name: "Second Team",
        number: teamNumber,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request(adminClient, "teams", {
        name: "Duplicate",
        number: teamNumber,
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await request(adminClient, "assignment", {
        uid: student.uid,
        assignment: { teamId, role: "mentor" },
      })
    ).status,
    200,
  );
  assert.equal((await old.get()).exists, false);
  assert.equal((await share.get()).exists, false);
  assert.equal(
    (await db.doc(`teams/${teamId}/members/${student.uid}`).get()).get("role"),
    "mentor",
  );
  assert.equal(
    (await request(adminClient, "status", { uid: manager.uid, disabled: true }))
      .status,
    400,
  );
  assert.equal(
    (await request(adminClient, "status", { uid: student.uid, disabled: true }))
      .status,
    200,
  );
  await signOut(studentClient);
  await assert.rejects(
    signInWithEmailAndPassword(studentClient, student.email, password),
    { code: "auth/user-disabled" },
  );
  assert.equal(
    (
      await request(adminClient, "status", {
        uid: student.uid,
        disabled: false,
      })
    ).status,
    200,
  );
  await signInWithEmailAndPassword(studentClient, student.email, password);
  const final = await (await request(adminClient, "directory")).json();
  assert.equal(
    final.users.find(({ uid }) => uid === student.uid).disabled,
    false,
  );
  assert.equal(
    final.users.find(({ uid }) => uid === student.uid).assignment.teamId,
    teamId,
  );
});
