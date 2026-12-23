const fs = require("node:fs");
const path = require("node:path");

const suffix = ".questions.json";
const identifier = /^[a-z0-9][a-z0-9._-]{0,119}$/;
const words = (value) => typeof value === "string" && value.trim().length > 0;
const id = (value) => typeof value === "string" && identifier.test(value);
const version = (value) =>
  Number.isInteger(value) && value >= 1 && value <= 100000;

function validateSet(set, filename) {
  function requireField(condition, message) {
    if (!condition) throw new Error(`${filename}: ${message}`);
  }
  function checkKeys(object, keys, at) {
    const unknown = Object.keys(object).filter((key) => !keys.includes(key));
    requireField(
      unknown.length === 0,
      `${at}: unknown field(s) ${unknown.join(", ")}`,
    );
  }
  requireField(id(set?.lessonId), "expected a stable lessonId");
  requireField(
    Array.isArray(set.questions) && set.questions.length > 0,
    "expected a nonempty questions array",
  );
  checkKeys(set, ["lessonId", "questions"], "question set");
  let checkpoints = 0;
  for (const [index, question] of set.questions.entries()) {
    const at = `questions[${index}]`;
    requireField(
      id(question?.id) && id(question.topicId),
      `${at}: expected id and topicId`,
    );
    checkKeys(
      question,
      [
        "id",
        "topicId",
        "topicTitle",
        "subtopicId",
        "subtopicTitle",
        "revision",
        "prompt",
        "explanation",
        "code",
        "options",
        "correctOption",
        "checkpointVersion",
      ],
      at,
    );
    requireField(words(question.topicTitle), `${at}: expected topicTitle`);
    requireField(
      (question.subtopicId === undefined &&
        question.subtopicTitle === undefined) ||
        (id(question.subtopicId) && words(question.subtopicTitle)),
      `${at}: subtopicId and subtopicTitle must be provided together`,
    );
    requireField(
      version(question.revision),
      `${at}: revision must be an integer from 1 to 100000`,
    );
    requireField(
      words(question.prompt) && words(question.explanation),
      `${at}: expected prompt and explanation`,
    );
    requireField(
      question.code === undefined ||
        (words(question.code?.language) && words(question.code?.text)),
      `${at}: code must include language and text`,
    );
    if (question.code)
      checkKeys(question.code, ["language", "text"], `${at}.code`);
    requireField(
      Array.isArray(question.options) &&
        question.options.length >= 2 &&
        question.options.every(
          (option) => id(option?.id) && words(option.text),
        ),
      `${at}: expected at least two options with id and text`,
    );
    question.options.forEach((option, i) =>
      checkKeys(option, ["id", "text"], `${at}.options[${i}]`),
    );
    const options = new Set(question.options.map((option) => option.id));
    requireField(
      options.size === question.options.length,
      `${at}: duplicate option id`,
    );
    requireField(
      new Set(question.options.map((option) => option.text.trim())).size ===
        options.size,
      `${at}: duplicate option text`,
    );
    requireField(
      options.has(question.correctOption),
      `${at}: correctOption must match an option id`,
    );
    if (question.checkpointVersion !== undefined) {
      requireField(
        version(question.checkpointVersion),
        `${at}: invalid checkpointVersion`,
      );
      checkpoints++;
    }
  }
  requireField(
    checkpoints <= 10,
    "a lesson checkpoint can contain at most 10 questions",
  );
}

function findFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) return findFiles(filename);
    return entry.isFile() && filename.endsWith(suffix) ? [filename] : [];
  });
}

function discover(siteDir, docs) {
  const kinds = new Map(
    docs.map((doc) => {
      const kind = doc.frontMatter?.learning_kind ?? "lesson";
      if (!["lesson", "setup", "reference", "overview"].includes(kind)) {
        throw new Error(`${doc.source}: invalid learning_kind ${kind}`);
      }
      return [doc.source, kind];
    }),
  );
  const root = path.join(siteDir, "docs", "training");
  const byStem = new Map(
    docs.map((doc) => [doc.source.replace(/\.mdx?$/, ""), doc]),
  );
  const sets = new Map();
  const questionIds = new Map();
  const lessonIds = new Set();
  const titles = new Map();
  for (const filename of findFiles(root).sort()) {
    const relative = path.relative(siteDir, filename).split(path.sep).join("/");
    const doc = byStem.get(`@site/${relative.slice(0, -suffix.length)}`);
    if (!doc)
      throw new Error(
        `${relative}: expected a published .md or .mdx lesson with the same filename stem`,
      );
    let set;
    try {
      set = JSON.parse(fs.readFileSync(filename, "utf8"));
    } catch (error) {
      throw new Error(`${relative}: ${error.message}`);
    }
    validateSet(set, relative);
    if (
      kinds.get(doc.source) !== "lesson" &&
      set.questions.some(
        ({ checkpointVersion }) => checkpointVersion !== undefined,
      )
    ) {
      throw new Error(
        `${relative}: completion checkpoints require learning_kind: lesson`,
      );
    }
    if (lessonIds.has(set.lessonId))
      throw new Error(`${relative}: duplicate lessonId ${set.lessonId}`);
    lessonIds.add(set.lessonId);
    for (const question of set.questions) {
      if (questionIds.has(question.id)) {
        throw new Error(
          `${relative}: duplicate question id ${question.id} (also in ${questionIds.get(question.id)})`,
        );
      }
      questionIds.set(question.id, relative);
      const topics = [[question.topicId, question.topicTitle]];
      if (question.subtopicId)
        topics.push([
          `${question.topicId}/${question.subtopicId}`,
          question.subtopicTitle,
        ]);
      for (const [key, title] of topics) {
        if (titles.has(key) && titles.get(key) !== title) {
          throw new Error(`${relative}: conflicting titles for ${key}`);
        }
        titles.set(key, title);
      }
    }
    sets.set(doc.source, set);
  }

  function chapterFor(course, directory) {
    const file = path.join(root, course, directory, "_category_.json");
    if (fs.existsSync(file)) {
      return {
        id: directory,
        title: JSON.parse(fs.readFileSync(file, "utf8")).label,
      };
    }
    if (course === "java") {
      return /^(08-generics|09-lambdas)$/.test(directory)
        ? { id: "generics-and-lambdas", title: "Generics ולמבדה" }
        : { id: "basics", title: "יסודות Java" };
    }
    return { id: "general", title: "נושאים כלליים" };
  }

  const lessons = docs
    .filter(
      (doc) =>
        sets.has(doc.source) ||
        (kinds.get(doc.source) === "lesson" &&
          /^@site\/docs\/training\/(java|robot)\/.+\//.test(doc.source)),
    )
    .map((doc) => {
      const [, , , course, directory = ""] = doc.source.split("/");
      const chapter = chapterFor(course, directory);
      const set = sets.get(doc.source);
      return {
        id: set?.lessonId ?? doc.id,
        title: doc.title,
        url: doc.permalink,
        course,
        chapter,
        kind: kinds.get(doc.source),
        questions: (set?.questions ?? []).map((question) => ({
          ...question,
          lessonId: set.lessonId,
        })),
      };
    });
  return { lessons };
}

module.exports = { discover, validateSet };
