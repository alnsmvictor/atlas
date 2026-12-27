// Copia a leitura do anúncio para a extensão, para existir uma versão só dela.
import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";

const source = readFileSync(new URL("../src/app/features/shopping/utils/save-button.ts", import.meta.url), "utf8");
const file = ts.createSourceFile("save-button.ts", source, ts.ScriptTarget.ES2022, true);
const reader = file.statements.find((node) => ts.isFunctionDeclaration(node) && node.name?.text === "readOpenPage");
if (!reader) throw new Error("readOpenPage não foi encontrada.");

const { outputText } = ts.transpileModule(reader.getText(file).replace(/^export /, ""), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None } });
writeFileSync(new URL("../../extensao/ler-pagina.js", import.meta.url), `// Gerado por npm run extensao. Mude em save-button.ts.\n${outputText.replace(/^"use strict";\s*/, "")}`);
