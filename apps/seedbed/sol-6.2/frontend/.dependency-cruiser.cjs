const base = require("./seedbed/dependency-cruiser.cjs");

module.exports = {
  ...base,
  forbidden: [
    ...base.forbidden,
    {
      name: "ui-only-imports-ui",
      severity: "error",
      from: { path: "^src/ui/" },
      to: { path: "^src/", pathNot: "^src/ui/" },
    },
  ],
  options: { ...base.options, tsPreCompilationDeps: true, tsConfig: { fileName: "tsconfig.json" } },
};
