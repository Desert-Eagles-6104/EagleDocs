const { spawn } = require("node:child_process");
const path = require("node:path");

const cli = path.join(
  __dirname,
  "../node_modules/@docusaurus/core/bin/docusaurus.mjs",
);

const server = spawn(
  process.execPath,
  [cli, "start", "--host", "127.0.0.1", "--port", "3021", "--no-open"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      EAGLEDOCS_LEARNING: "on",
      EAGLEDOCS_LEARNING_PREVIEW: "1",
    },
  },
);
server.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
server.on("exit", (code) => {
  process.exitCode = code ?? 1;
});
