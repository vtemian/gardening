const config = require("./seedbed/dependency-cruiser.cjs");

module.exports = {
  ...config,
  options: {
    ...config.options,
    tsPreCompilationDeps: true,
  },
};
