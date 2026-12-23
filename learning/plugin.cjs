const { discover } = require("./catalog.cjs");
const path = require("node:path");

module.exports = function learningCatalog({ siteDir }) {
  return {
    name: "learning-catalog",
    getThemePath: () => path.join(__dirname, "theme"),
    getPathsToWatch: () => [
      "docs/training/**/*.questions.json",
      "docs/training/**/_category_.json",
    ],
    allContentLoaded({ allContent, actions }) {
      const docs =
        allContent["docusaurus-plugin-content-docs"].default.loadedVersions[0]
          .docs;
      // Respect sidebar progression where Docusaurus provides predecessor links.
      const byUrl = new Map(docs.map((doc) => [doc.permalink, doc]));
      const visited = new Set();
      const ordered = [];
      function append(doc) {
        if (visited.has(doc.permalink)) return;
        visited.add(doc.permalink);
        const previous = byUrl.get(doc.previous?.permalink);
        if (previous) append(previous);
        ordered.push(doc);
      }
      docs.forEach(append);
      actions.setGlobalData(discover(siteDir, ordered));
    },
  };
};
