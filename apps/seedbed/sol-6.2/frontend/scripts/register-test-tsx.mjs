import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import ts from "typescript";

registerHooks({
  load(url, context, nextLoad) {
    if (!url.startsWith("file:") || !url.endsWith(".test.tsx")) {
      return nextLoad(url, context);
    }

    const fileName = fileURLToPath(url);
    const input = readFileSync(fileName, "utf8");
    const { outputText } = ts.transpileModule(input, {
      fileName,
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        inlineSourceMap: true,
        inlineSources: true,
      },
    });

    return { format: "module", source: outputText, shortCircuit: true };
  },
});
