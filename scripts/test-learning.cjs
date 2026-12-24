const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const ts = require("typescript");
const { discover, validateSet } = require("../learning/catalog.cjs");

function load(name) {
  const file = path.join(__dirname, "../src/learning", `${name}.ts`);
  const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  new Function("exports", "require", outputText)(exports, (specifier) =>
    load(specifier.replace(/^\.\//, "")),
  );
  return exports;
}

const {
  arrangeQuestions,
  evaluate,
  lessonQuestions,
  practice,
  practiceChapters,
  practiceGroups,
} = load("questions");
const { checkpoint, learningProgress } = load("progress");
const { reviewQueue, updateReview } = load("review");
const { summarize } = load("knowledge");
const { transitionAccount } = load("accountState");
const { rewards } = load("rewards");
const { createPreview } = load("preview");
const { githubPhotoUrl } = load("account");
const { createReadCache } = load("readCache");

test("personal reads share pending and recent results, including missing data", async () => {
  const cache = createReadCache(60_000);
  let reads = 0;
  async function load() {
    reads++;
    return null;
  }
  const pending = cache.read(load);
  assert.equal(cache.read(load), pending);
  assert.equal(await pending, null);
  assert.equal(await cache.read(load), null);
  assert.equal(reads, 1);
});

test("expired reads and failed reads can be fetched again", async () => {
  const cache = createReadCache(0);
  await assert.rejects(
    cache.read(async () => {
      throw new Error("offline");
    }),
    /offline/,
  );
  assert.equal(await cache.read(async () => "reconnected"), "reconnected");
  assert.equal(await cache.read(async () => "refreshed"), "refreshed");
});

test("a pending read cannot replace a successful write or revive invalidated data", async () => {
  const cache = createReadCache(60_000);
  const stale = cache.read(async () => "old");
  cache.set("written");
  assert.equal(await stale, "old");
  assert.equal(await cache.read(async () => "unused"), "written");
  cache.invalidate();
  const pending = cache.read(async () => "before save");
  cache.invalidate();
  assert.equal(await pending, "before save");
  assert.equal(await cache.read(async () => "after save"), "after save");
});

const repository = path.join(__dirname, "..");
const java = {
  source: "@site/docs/training/java/01-variables/index.mdx",
  permalink: "/variables/",
  title: "Variables",
};
const robot = {
  source:
    "@site/docs/training/robot/04-building-a-mechanism/03-building-commands.mdx",
  permalink: "/commands/",
  title: "Commands",
};
// Keep these domain-test samples independent of new lessons in the site catalog.
const temporaryDirectory = path.resolve(os.tmpdir());
const root = fs.mkdtempSync(
  path.join(temporaryDirectory, "eagledocs-fixtures-"),
);
test.after(() => {
  if (path.dirname(root) === temporaryDirectory) {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
for (const { source } of [java, robot]) {
  const relative = source
    .replace(/^@site\//, "")
    .replace(/\.mdx$/, ".questions.json");
  const destination = path.join(root, relative);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(path.join(repository, relative), destination);
}
const {
  lessons: [lesson, advanced],
} = discover(root, [java, robot]);
const [first, second, optional] = lesson.questions;
const [firstDefinition] =
  require("../docs/training/java/01-variables/index.questions.json").questions;
const answer = (question, correct) => ({ question, correct });
const now = 1_800_000_000_000;

test("navbar photos use the GitHub provider avatar and fall back for missing or invalid photos", () => {
  const avatar = "https://avatars.githubusercontent.com/u/1?v=4";
  const github = (photoURL) => ({ providerId: "github.com", photoURL });
  assert.equal(
    githubPhotoUrl([
      { providerId: "google.com", photoURL: avatar },
      github(avatar),
    ]),
    avatar,
  );
  assert.equal(
    githubPhotoUrl([{ providerId: "google.com", photoURL: avatar }]),
    undefined,
  );
  for (const invalid of [
    null,
    "",
    "not a url",
    avatar.replace("https:", "http:"),
    "https://avatars.githubusercontent.com.example.org/u/1",
    "https://avatars.githubusercontent.com:1234/u/1",
  ]) {
    assert.equal(githubPhotoUrl([github(invalid)]), undefined);
  }
});

test("a quiz independently shuffles questions and options without changing answer identities", () => {
  const input = [...lesson.questions, ...advanced.questions];
  const originalOptions = input.map(({ options }) =>
    options.map(({ id }) => id),
  );
  const shuffled = arrangeQuestions(input, () => 0);
  assert.notDeepEqual(
    shuffled.map(({ id }) => id),
    input.map(({ id }) => id),
  );
  for (const question of shuffled) {
    const index = input.findIndex(({ id }) => id === question.id);
    assert.notDeepEqual(
      question.options.map(({ id }) => id),
      originalOptions[index],
    );
    assert.equal(evaluate(question, question.correctOption).correct, true);
  }
  assert.deepEqual(
    input.map(({ options }) => options.map(({ id }) => id)),
    originalOptions,
  );
});

test("focused practice groups topics by course and combines matching lessons within a course", () => {
  const extraLesson = {
    ...lesson,
    id: "extra",
    questions: [{ ...first, id: "extra-question" }],
  };
  const groups = practiceGroups([lesson, advanced, extraLesson]);
  assert.deepEqual([...groups.keys()], ["java", "robot"]);
  assert.equal(
    groups.get("java").get(first.topicId).questions.length,
    lesson.questions.length + 1,
  );
  assert.equal(groups.get("robot").has(first.topicId), false);
  const anotherChapter = {
    ...extraLesson,
    chapter: { id: "other", title: "Other" },
  };
  const chapters = practiceChapters([
    lesson,
    advanced,
    anotherChapter,
    { ...lesson, questions: [] },
  ]);
  assert.deepEqual(
    [...chapters.get("java").keys()],
    [lesson.chapter.id, "other"],
  );
  assert.deepEqual(chapters.get("java").get(lesson.chapter.id).lessons, [
    lesson,
  ]);
  assert.deepEqual(chapters.get("robot").get(advanced.chapter.id).lessons, [
    advanced,
  ]);
});

test("lesson quizzes include optional practice and reserve space for every checkpoint", () => {
  assert.equal(
    lessonQuestions(lesson.questions).length,
    lesson.questions.length,
  );
  const extras = Array.from({ length: 12 }, (_, index) => ({
    ...optional,
    id: `extra.${index}`,
  }));
  const selected = lessonQuestions([...extras, first, second], () => 0);
  assert.equal(selected.length, 10);
  assert.deepEqual(
    selected.filter((question) => question.checkpointVersion),
    [first, second],
  );
});

test("progress lists exclude setup, reference and overview pages", () => {
  const kinds = ["setup", "reference", "overview"];
  const supportPages = kinds.map((kind) => ({
    source: `@site/docs/training/robot/01-getting-started/${kind}.mdx`,
    frontMatter: { learning_kind: kind },
  }));
  const { lessons } = discover(root, [...supportPages, java, robot]);
  assert.deepEqual(
    lessons.map(({ id }) => id),
    [lesson.id, advanced.id],
  );
  const reference = { ...lesson, kind: "reference", id: "reference" };
  assert.equal(
    learningProgress([reference, advanced], new Map()).next,
    advanced,
  );
  assert.throws(
    () =>
      discover(root, [
        { ...java, frontMatter: { learning_kind: "reference" } },
        robot,
      ]),
    /completion checkpoints require learning_kind: lesson/,
  );
});

test("preview shows private progress and updates the mentor report when sharing changes", async () => {
  const { service, student, mentor } = createPreview(
    [...lesson.questions, ...advanced.questions],
    now,
  );
  assert.deepEqual(await service.membership(student), {
    teamId: "desert-eagles-6104",
    teamName: "Desert Eagles",
    teamNumber: 6104,
    role: "student",
  });
  assert.equal((await service.membership(mentor)).role, "mentor");
  assert.equal(
    checkpoint(lesson, (await service.personal(student)).reviews),
    "complete",
  );
  await assert.rejects(service.students(student), /Mentor access required/);
  assert.ok(
    (await service.students(mentor)).find(({ uid }) => uid === student.uid)
      .evidence,
  );
  await service.share(student, false);
  assert.equal(
    (await service.students(mentor)).find(({ uid }) => uid === student.uid)
      .evidence,
    null,
  );
  const id = service.sessionId(student);
  const initial = (await service.personal(student)).reviewSessions;
  await service.save(student, id, "review", [answer(first, true)]);
  await service.save(student, id, "review", [answer(first, true)]);
  assert.equal((await service.personal(student)).reviewSessions, initial + 1);
});

test("discovers colocated sets and rejects orphans and duplicate question IDs", (t) => {
  assert.equal(lesson.id, "java.variables");
  assert.equal(advanced.questions[0].lessonId, advanced.id);
  assert.throws(() => discover(root, [java]), /published .md or .mdx lesson/);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "eagledocs-questions-"));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const directory = path.join(temp, "docs/training/java");
  fs.mkdirSync(directory, { recursive: true });
  for (const id of ["a", "b"]) {
    fs.writeFileSync(
      path.join(directory, `${id}.questions.json`),
      JSON.stringify({
        lessonId: id,
        questions: [firstDefinition],
      }),
    );
  }
  assert.throws(
    () =>
      discover(
        temp,
        ["a", "b"].map((id) => ({
          source: `@site/docs/training/java/${id}.mdx`,
        })),
      ),
    /b.questions.json: duplicate question id/,
  );
});

test("rejects malformed required fields, options, revisions and checkpoints", () => {
  for (const changes of [
    { revision: 0 },
    { revision: 1.5 },
    { prompt: " " },
    { correctOption: "missing" },
    { options: [first.options[0], first.options[0]] },
    { checkpointVersion: -1 },
    { subtopicTitle: undefined },
    { code: { language: "java" } },
    { checkPointVersion: 1 },
  ]) {
    assert.throws(
      () =>
        validateSet(
          {
            lessonId: lesson.id,
            questions: [{ ...firstDefinition, ...changes }],
          },
          "fixture",
        ),
      /fixture: questions\[0\]/,
    );
  }
});

test("evaluates stable answer IDs, including after option reordering", () => {
  assert.equal(evaluate(first, first.correctOption).correct, true);
  assert.equal(
    evaluate(
      { ...first, options: [...first.options].reverse() },
      first.options[0].id,
    ).correct,
    false,
  );
  assert.throws(() => evaluate(first, "missing"));
  assert.deepEqual(
    practice(
      [...lesson.questions, ...advanced.questions],
      first.topicId,
      () => 0,
    ).length,
    lesson.questions.length,
  );
});

test("checkpoint progress survives a review miss and optional additions", () => {
  const state = new Map();
  const untracked = { ...lesson, id: "untracked", questions: [] };
  assert.equal(checkpoint(untracked, state), "untracked");
  assert.equal(checkpoint(lesson, state), "unknown");
  state.set(first.id, updateReview(undefined, answer(first, true), now));
  assert.equal(checkpoint(lesson, state), "partial");
  state.set(second.id, updateReview(undefined, answer(second, true), now));
  state.set(
    first.id,
    updateReview(state.get(first.id), answer(first, false), now + 1),
  );
  assert.equal(checkpoint(lesson, state), "complete");
  assert.equal(
    learningProgress([untracked, lesson, advanced], state).next,
    advanced,
  );
  assert.equal(
    checkpoint(
      {
        ...lesson,
        questions: [{ ...first, checkpointVersion: 2 }, second, optional],
      },
      state,
    ),
    "partial",
  );
  assert.equal(
    checkpoint(
      { ...lesson, questions: [{ ...first, revision: 2 }, second, optional] },
      state,
    ),
    "complete",
  );
});

test("review intervals grow, misses return sooner, and revised questions reset counters", () => {
  const initial = updateReview(undefined, answer(first, true), now);
  const repeated = updateReview(
    initial,
    answer(first, true),
    initial.nextReview,
  );
  assert.ok(repeated.intervalMinutes > initial.intervalMinutes);
  const missed = updateReview(
    repeated,
    answer(first, false),
    repeated.nextReview,
  );
  assert.ok(missed.intervalMinutes < initial.intervalMinutes);
  assert.equal(missed.streak, 0);
  const revised = updateReview(
    missed,
    answer({ ...first, revision: 2 }, false),
    missed.nextReview,
  );
  assert.equal(revised.incorrect, 1);
  assert.equal(revised.correct, 0);
  assert.equal(revised.checkpointPassed, 1);
  assert.equal(updateReview(revised, answer(first, true), now), revised);
});

test("review only draws from exposed lessons and bounds a backlog", () => {
  const questions = [...lesson.questions, ...advanced.questions];
  const wrong = updateReview(undefined, answer(first, false), now);
  const state = new Map([[first.id, wrong]]);
  assert.deepEqual(reviewQueue(questions, new Map(), now), []);
  assert.deepEqual(
    reviewQueue(questions, state, now)
      .map(({ id }) => id)
      .sort(),
    lesson.questions
      .filter(({ id }) => id !== first.id)
      .map(({ id }) => id)
      .sort(),
  );
  assert.equal(reviewQueue(questions, state, wrong.nextReview)[0].id, first.id);
  assert.equal(
    reviewQueue(
      [
        ...questions,
        ...Array.from({ length: 20 }, (_, i) => ({
          ...optional,
          id: `new.${i}`,
        })),
      ],
      state,
      now,
    ).length,
    8,
  );
});

test("knowledge requires evidence across different current questions", () => {
  const state = new Map();
  for (const question of [first, second]) {
    const wrong = updateReview(undefined, answer(question, false), now);
    state.set(question.id, wrong);
  }
  assert.equal(summarize(lesson.questions, state)[0].label, "אין מספיק נתונים");
  for (const question of [first, second])
    state.set(
      question.id,
      updateReview(state.get(question.id), answer(question, false), now),
    );
  assert.equal(summarize(lesson.questions, state)[0].repeatedMisses, 2);
  assert.equal(
    summarize([{ ...first, revision: 2 }, second], state)[0].repeatedMisses,
    1,
  );
  for (const question of [first, second])
    state.set(
      question.id,
      updateReview(state.get(question.id), answer(question, true), now),
    );
  assert.equal(
    summarize(lesson.questions, state)[0].label,
    "תשובות אחרונות טובות",
  );
});

test("account scope resets on logout and account switches, not for the same UID", () => {
  const guest = { account: null, generation: 0 };
  const user = transitionAccount(guest, { uid: "a", name: "same" });
  assert.equal(user.generation, 1);
  assert.equal(
    transitionAccount(user, { uid: "a", name: "another" }).generation,
    1,
  );
  const switched = transitionAccount(user, { uid: "b", name: "same" });
  assert.equal(switched.generation, 2);
  assert.equal(transitionAccount(switched, null).generation, 3);
});

test("replaying correct answers cannot duplicate permanent awards", () => {
  const original = updateReview(undefined, answer(first, true), now);
  const repeated = updateReview(original, answer(first, true), now);
  assert.deepEqual(
    rewards(new Map([[first.id, original]]), 1),
    rewards(new Map([[first.id, repeated]]), 1),
  );
});
