const { createServer } = require("node:http");
const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");

const defaultTeam = {
  id: "desert-eagles-6104",
  teamName: "Desert Eagles",
  teamNumber: 6104,
};
const basePath = "/docs/admin-api/";

class RequestError extends Error {
  constructor(status) {
    super(String(status));
    this.status = status;
  }
}

function requireValid(value) {
  if (!value) throw new RequestError(400);
}

async function jsonBody(request) {
  requireValid(
    request.headers["content-type"]?.split(";")[0] === "application/json",
  );
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > 4096) {
      request.resume();
      throw new RequestError(413);
    }
    chunks.push(chunk);
  }
  let data;
  try {
    data = JSON.parse(Buffer.concat(chunks));
  } catch {
    throw new RequestError(400);
  }
  requireValid(data && typeof data === "object" && !Array.isArray(data));
  return data;
}

function createAdminServer({ auth, db, managers }) {
  const teams = db.collection("teams");
  const assignments = db.collection("teamAssignments");
  const blocked = db.collection("blockedAccounts");
  const statusChanges = new Map();
  const member = (team, uid) => teams.doc(team).collection("members").doc(uid);
  const consent = (uid) => db.doc(`users/${uid}/sharing/team`);

  async function authorize(request) {
    const token = /^Bearer (\S+)$/.exec(
      request.headers.authorization ?? "",
    )?.[1];
    if (!token) throw new RequestError(401);
    let identity;
    try {
      identity = await auth.verifyIdToken(token, true);
    } catch {
      throw new RequestError(401);
    }
    if (
      !managers.has(identity.uid) ||
      (await blocked.doc(identity.uid).get()).exists
    )
      throw new RequestError(403);
  }

  async function directory() {
    const [teamDocs, assignmentDocs, blockedDocs] = await Promise.all([
      teams.get(),
      assignments.get(),
      blocked.get(),
    ]);
    const availableTeams = [
      defaultTeam,
      ...teamDocs.docs.flatMap((doc) => {
        const { displayName, teamNumber } = doc.data();
        return doc.id !== defaultTeam.id &&
          typeof displayName === "string" &&
          Number.isSafeInteger(teamNumber)
          ? [{ id: doc.id, teamName: displayName, teamNumber }]
          : [];
      }),
    ].sort((a, b) => a.teamNumber - b.teamNumber);
    const teamById = new Map(
      assignmentDocs.docs.map((doc) => [doc.id, doc.get("teamId")]),
    );
    const disabledIds = new Set(blockedDocs.docs.map((doc) => doc.id));
    const roster = new Map();
    const rosters = await Promise.all(
      availableTeams.map((team) =>
        teams.doc(team.id).collection("members").get(),
      ),
    );
    rosters.forEach((snapshot, index) => {
      const teamId = availableTeams[index].id;
      for (const memberDoc of snapshot.docs) {
        const role = memberDoc.get("role");
        if (
          (teamById.get(memberDoc.id) ?? defaultTeam.id) === teamId &&
          (role === "student" || role === "mentor")
        ) {
          roster.set(memberDoc.id, { teamId, role });
        }
      }
    });
    const users = [];
    let pageToken;
    do {
      const page = await auth.listUsers(1000, pageToken);
      for (const user of page.users) {
        users.push({
          uid: user.uid,
          name: user.displayName || user.email || user.uid,
          email: user.email || "",
          lastSignIn: user.metadata.lastSignInTime || null,
          disabled: user.disabled || disabledIds.has(user.uid),
          manager: managers.has(user.uid),
          assignment: roster.get(user.uid) ?? null,
        });
      }
      pageToken = page.pageToken;
    } while (pageToken);
    return { teams: availableTeams, users };
  }

  async function createTeam({ name, number }) {
    requireValid(
      typeof name === "string" &&
        name.trim().length > 0 &&
        name.trim().length <= 100,
    );
    requireValid(
      Number.isSafeInteger(number) && number >= 1 && number <= 999999,
    );
    if (number === defaultTeam.teamNumber) throw new RequestError(409);
    try {
      await teams
        .doc(`team-${number}`)
        .create({ displayName: name.trim(), teamNumber: number });
    } catch (failure) {
      if (failure.code === 6 || failure.code === "already-exists")
        throw new RequestError(409);
      throw failure;
    }
  }

  async function assign({ uid, assignment }) {
    requireValid(typeof uid === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(uid));
    requireValid(
      assignment === null ||
        (assignment &&
          typeof assignment.teamId === "string" &&
          (assignment.teamId === defaultTeam.id ||
            /^team-[1-9][0-9]{0,5}$/.test(assignment.teamId)) &&
          ["student", "mentor"].includes(assignment.role)),
    );
    const user = await auth.getUser(uid);
    const pointer = assignments.doc(uid);
    await db.runTransaction(async (transaction) => {
      const previous =
        (await transaction.get(pointer)).get("teamId") ?? defaultTeam.id;
      const oldMember = member(previous, uid);
      const record = await transaction.get(oldMember);
      const target = assignment?.teamId;
      if (
        target &&
        target !== defaultTeam.id &&
        !(await transaction.get(teams.doc(target))).exists
      )
        throw new RequestError(400);
      if (target === previous && record.get("role") === assignment?.role)
        return;
      if (record.exists && target !== previous) transaction.delete(oldMember);
      if (assignment) {
        const displayName = String(
          record.get("displayName") || user.displayName || user.email || uid,
        ).slice(0, 100);
        transaction.set(member(target, uid), {
          role: assignment.role,
          displayName,
        });
      }
      if (target && target !== defaultTeam.id)
        transaction.set(pointer, { teamId: target });
      else transaction.delete(pointer);
      transaction.delete(consent(uid));
      transaction.delete(
        teams.doc(defaultTeam.id).collection("joinRequests").doc(uid),
      );
    });
  }

  async function updateStatus(uid, disabled) {
    await auth.getUser(uid);
    if (disabled) {
      const batch = db.batch();
      batch.set(blocked.doc(uid), { disabled: true });
      batch.delete(consent(uid));
      batch.delete(
        teams.doc(defaultTeam.id).collection("joinRequests").doc(uid),
      );
      await batch.commit();
      await auth.updateUser(uid, { disabled: true });
      await auth.revokeRefreshTokens(uid);
    } else {
      await auth.updateUser(uid, { disabled: false });
      await blocked.doc(uid).delete();
    }
  }

  async function setDisabled({ uid, disabled }) {
    requireValid(typeof uid === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(uid));
    requireValid(typeof disabled === "boolean" && !managers.has(uid));
    const previous = statusChanges.get(uid) ?? Promise.resolve();
    const change = previous
      .catch(() => {})
      .then(() => updateStatus(uid, disabled));
    statusChanges.set(uid, change);
    try {
      await change;
    } finally {
      if (statusChanges.get(uid) === change) statusChanges.delete(uid);
    }
  }

  return createServer(async (request, response) => {
    const send = (status, body = {}) => {
      response.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      response.end(JSON.stringify(body));
    };
    try {
      const route = request.url?.split("?")[0];
      if (!route?.startsWith(basePath)) return send(404);
      await authorize(request);
      if (request.method === "GET" && route === `${basePath}access`)
        return send(200, { allowed: true });
      if (request.method === "GET" && route === `${basePath}directory`)
        return send(200, await directory());
      if (request.method !== "POST") return send(404);
      const actions = {
        teams: createTeam,
        assignment: assign,
        status: setDisabled,
      };
      const action =
        Object.hasOwn(actions, route.slice(basePath.length)) &&
        actions[route.slice(basePath.length)];
      if (!action) return send(404);
      await action(await jsonBody(request));
      send(200);
    } catch (failure) {
      if (failure instanceof RequestError) return send(failure.status);
      if (failure.code === "auth/user-not-found") return send(404);
      console.error("Admin API operation failed", failure.code ?? failure.name);
      send(500);
    }
  });
}

if (require.main === module) {
  const projectId = process.env.EAGLEDOCS_FIREBASE_PROJECT_ID;
  const managers = new Set(
    (process.env.EAGLEDOCS_ADMIN_UIDS ?? "")
      .split(",")
      .map((uid) => uid.trim())
      .filter(Boolean),
  );
  if (!projectId || !managers.size)
    throw new Error("Set the Firebase project and administrator UIDs");
  const app = initializeApp({ projectId });
  const port = Number(process.env.EAGLEDOCS_ADMIN_PORT ?? 3042);
  createAdminServer({
    auth: getAuth(app),
    db: getFirestore(app),
    managers,
  }).listen(port, "127.0.0.1", () =>
    console.log(`EagleDocs admin API listening on 127.0.0.1:${port}`),
  );
}

module.exports = { createAdminServer };
