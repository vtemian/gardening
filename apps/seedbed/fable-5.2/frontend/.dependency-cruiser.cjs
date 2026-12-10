const PROJECT = process.env.SEEDBED_TSCONFIG;
const TESTS = "(\\.(test|spec)\\.[mc]?[jt]sx?$|/__tests__/|(^|/)tests?/)";

const READ_BY_VITE = ["(^|/)vite\\.config\\.ts$", "(^|/)src/test-setup\\.ts$"];

module.exports = {
  forbidden: [
    { name: "no-circular", severity: "error", from: {}, to: { circular: true } },
    { name: "no-unresolvable", severity: "error", from: {}, to: { couldNotResolve: true } },
    {
      name: "production-never-imports-tests",
      severity: "error",
      from: { pathNot: TESTS },
      to: { path: TESTS },
    },
    {
      name: "no-orphans",
      severity: "error",
      from: {
        orphan: true,
        pathNot: [TESTS, "\\.d\\.[mc]?ts$", "(^|/)(main|index)\\.[mc]?[jt]sx?$", ...READ_BY_VITE],
      },
      to: {},
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    ...(PROJECT ? { tsConfig: { fileName: PROJECT } } : {}),
    exclude: { path: "(^|/)(dist|build|coverage|node_modules|seedbed)/" },
    enhancedResolveOptions: {
      extensions: [".ts", ".tsx", ".mts", ".cts", ".js", ".jsx", ".mjs", ".cjs", ".json"],
      mainFields: ["module", "main", "types"],
      exportsFields: ["exports"],
      conditionNames: ["import", "module", "browser", "default", "types"],
    },
  },
};
