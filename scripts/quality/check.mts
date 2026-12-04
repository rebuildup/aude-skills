#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { fromMarkdown } from "mdast-util-from-markdown";
import { parseDocument } from "yaml";
import { parse as parseToml } from "smol-toml";
import { spawnSync } from "node:child_process";

class ToolExecutionError extends Error {}

type Finding = { code: string; path: string; detail: string };
const ignored = new Set([
  ".git",
  "node_modules",
  ".tmp",
  ".DS_Store",
]);

type ReferenceNode = {
  type: string; url?: string; value?: string; identifier?: string;
  children?: ReferenceNode[]; position?: { start: { line: number } };
};
const normalizedPath = (path: string): string => path.replaceAll("\\", "/");
const canonicalPrefix = "https://github.com/rebuildup/aude-skills/blob/main/";
const labelOf = (node: ReferenceNode): string =>
  node.value ?? (node.children ?? []).map(labelOf).join("");
function inspectAuthoredReferences(
  root: string,
  files: string[],
  report: (code: string, path: string, detail: string) => void,
): void {
  const known = files.flatMap((file) => {
    const match = /^skills\/([^/]+)\/SKILL\.md$/.exec(normalizedPath(relative(root, file)));
    return match ? [match[1]] : [];
  });
  const names = known.filter((name) => /^[a-z0-9-]+$/.test(name));
  // Plain "onboarding" is also an activity; exact inline-code names still count.
  const prosePatterns = names.filter((name) => name.includes("-")).map((name) => [
    name, new RegExp("(?<![a-zA-Z0-9_./-])" + name + "(?![a-zA-Z0-9_/-]|\\.[a-zA-Z0-9])")
  ] as const);
  const headings = new Map<string, Set<string>>();
  function anchors(target: string): Set<string> {
    const cached = headings.get(target);
    if (cached) return cached;
    const ids = new Set<string>();
    const duplicates = new Map<string, number>();
    const destination = readFileSync(target, "utf8");
    function visit(node: ReferenceNode) {
      if (node.type === "heading") {
        const slug = labelOf(node).toLowerCase().trim().replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, "").replace(/ /g, "-");
        const count = duplicates.get(slug) ?? 0;
        duplicates.set(slug, count + 1);
        ids.add(count ? slug + "-" + count : slug);
      }
      if (node.type === "html") {
        for (const match of (node.value ?? "").matchAll(/(?:id|name)=["']([^"']+)["']/g)) ids.add(match[1]);
      }
      for (const child of node.children ?? []) visit(child);
    }
    visit(fromMarkdown(destination));
    headings.set(target, ids);
    return ids;
  }
  for (const file of files) {
    const sourcePath = normalizedPath(relative(root, file));
    if (!/^(?:skills\/[^/]+\/.*\.md|organization\/.*\.md|constitution\/.*\.md|templates\/.*\.md|docs\/(?:policy-[^/]+\.md|roles\/.*\.md|adr\/.*\.md|specs\/.*\.md)|formal\/README\.md|scripts\/.*\/README\.md|README\.md|CONTRIBUTING\.md|PROMPT\.ja\.md)$/.test(sourcePath)) continue;
    const owner = /^skills\/([^/]+)\//.exec(sourcePath)?.[1];
    const ownEntry = owner !== undefined && sourcePath === "skills/" + owner + "/SKILL.md";
    const source = readFileSync(file, "utf8").replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, (header) => header.replace(/[^\n]/g, " "));
    const ast: ReferenceNode = fromMarkdown(source);
    const definitions = new Map<string, string>();
    function collect(node: ReferenceNode) {
      if (node.type === "definition" && node.identifier && node.url) definitions.set(node.identifier, node.url);
      for (const child of node.children ?? []) collect(child);
    }
    collect(ast);
    function checkReference(node: ReferenceNode, href: string) {
      const label = labelOf(node).trim();
      const targetSkill = names.includes(label) ? label : undefined;
      const canonical = href.startsWith(canonicalPrefix);
      const isRelative = !/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(href);
      let target: string | undefined;
      const line = node.position?.start.line ?? 0;
      try {
        const value = decodeURIComponent(href.split(/[?#]/)[0]);
        if (canonical) target = resolve(root, value.slice(canonicalPrefix.length));
        else if (isRelative && value) target = resolve(dirname(file), value);
        else if (href.startsWith("#")) target = file;
      } catch {
        report("BROKEN_REFERENCE", sourcePath, "line " + line + ": " + href);
        return;
      }
      if (process.env.AUDE_REFERENCE_INVENTORY === "1") console.log(JSON.stringify({ source: sourcePath, line, label, href, distribution: canonical ? "canonical-upstream" : isRelative ? "local" : href.startsWith("#") ? "anchor" : "external", resolved: target ? existsSync(target) : null }));
      if (canonical && (!target || !existsSync(target))) report("BROKEN_CANONICAL_REFERENCE", sourcePath, "line " + line + ": " + href);
      if (owner && isRelative && target && !normalizedPath(relative(root, target)).startsWith("skills/" + owner + "/")) {
        report("NONPORTABLE_SKILL_REFERENCE", sourcePath, "line " + line + ": " + href);
      }
      if (targetSkill && (!target || normalizedPath(relative(root, target)) !== "skills/" + targetSkill + "/SKILL.md")) {
        report("WRONG_SKILL_REFERENCE", sourcePath, "line " + line + ": " + label + " -> " + href);
      }
      const fragment = href.split("#")[1];
      if (fragment && target && target.endsWith(".md") && existsSync(target)) {
        try {
          if (!anchors(target).has(decodeURIComponent(fragment))) report("MISSING_REFERENCE_ANCHOR", sourcePath, "line " + line + ": " + href);
        } catch { report("MISSING_REFERENCE_ANCHOR", sourcePath, "line " + line + ": " + href); }
      }
    }
    function checkAuthored(node: ReferenceNode) {
      if (node.type === "link" || node.type === "linkReference") {
        const href = node.url ?? definitions.get(node.identifier ?? "");
        if (href) checkReference(node, href);
        return;
      }
      if (["code", "html", "image", "imageReference", "definition"].includes(node.type)) return;
      if (node.type === "inlineCode" || node.type === "text") {
        const value = node.value ?? "";
        const candidates = node.type === "inlineCode" ? names.filter((name) => value === name) : prosePatterns.filter(([, pattern]) => pattern.test(value)).map(([name]) => name);
        for (const name of candidates) {
          if (name === owner && ownEntry) continue;
          // The ADR describes a resource-efficiency property, not the later skill.
          if (sourcePath === "docs/adr/ADR-0009.md" && name === "resource-efficiency" && value.includes("resource-efficiency invariant")) continue;
          report("UNLINKED_SKILL_REFERENCE", sourcePath, "line " + (node.position?.start.line ?? 0) + ": " + name);
        }
      }
      for (const child of node.children ?? []) checkAuthored(child);
    }
    checkAuthored(ast);
  }
}

export function inspect(root: string): Finding[] {
  root = resolve(root);
  const findings: Finding[] = [],
    files: string[] = [];
  const report = (code: string, path: string, detail: string) =>
    findings.push({ code, path, detail });
  function walk(dir: string) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (ignored.has(entry.name)) continue;
      const path = join(dir, entry.name);
      const local = normalizedPath(relative(root, path));
      // These roots have no authorized owner in aude-skills.
      if ((entry.isDirectory() || entry.isSymbolicLink()) && /^(?:\.reference|plans|evidence|evals|e2e|external|integration|fixtures|docs\/(?:plans|evidence|audits))$/.test(local)) {
        report("INVALID_ARTIFACT_LOCATION", local, "use Issue/PR, .tmp, or the owning feature");
        continue;
      }
      if (entry.isSymbolicLink()) {
        report(
          "UNCLASSIFIED_SYMLINK",
          relative(root, path),
          "materialize or explicitly classify before analysis",
        );
        continue;
      }
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) files.push(path);
    }
  }
  walk(root);
  const classified = new Set([
    ".mts",
    ".cts",
    ".ts",
    ".tsx",
    ".js",
    ".jsx",
    ".mjs",
    ".cjs",
    ".md",
    ".json",
    ".yaml",
    ".yml",
    ".toml",
    ".sh",
    ".tla",
    ".cfg",
    ".tsv",
    ".txt",
    ".log",
  ]);
  const special = new Set([
    "LICENSE",
    ".gitignore",
    ".gitattributes",
    "bun.lock",
  ]);
  for (const path of files) {
    const local = relative(root, path),
      extension = extname(path),
      text = readFileSync(path, "utf8");
    if (extension === ".md" && /(?:^|\/)(?:\d{4}-\d{2}-\d{2}[-_].*plan|plan[-_]\d{4}-\d{2}-\d{2}.*)\.md$/i.test(normalizedPath(local)))
      report("INVALID_ARTIFACT_LOCATION", local, "ticket plans belong in the GitHub Issue");
    if (!classified.has(extension) && !special.has(basename(path)))
      report(
        "UNCLASSIFIED_FILE",
        local,
        "add a justified analysis classification",
      );
    try {
      if (extension === ".json") {
        if (/^tsconfig(?:\.[^.]+)*\.json$/.test(basename(path))) {
          const config = ts.readConfigFile(path, ts.sys.readFile);
          if (config.error)
            throw Error(
              ts.flattenDiagnosticMessageText(config.error.messageText, "\n"),
            );
        } else JSON.parse(text);
      }
      if (extension === ".yaml" || extension === ".yml") {
        const doc = parseDocument(text);
        if (doc.errors.length)
          throw Error(doc.errors.map((x) => x.message).join("; "));
      }
      if (extension === ".toml") parseToml(text);
      if (extension === ".sh") {
        const result = spawnSync("bash", ["-n", path], {
          encoding: "utf8",
          timeout: 10000,
          killSignal: "SIGKILL",
        });
        if (result.error || result.signal || result.status === null)
          throw new ToolExecutionError(
            result.error?.message ?? "bash terminated: " + result.signal,
          );
        if (result.status !== 0) throw Error(result.stderr);
        const lint = spawnSync("shellcheck", ["--shell=bash", path], {
          encoding: "utf8",
          timeout: 10000,
          killSignal: "SIGKILL",
        });
        if (
          lint.error ||
          lint.signal ||
          lint.status === null ||
          lint.status > 1
        )
          throw new ToolExecutionError(
            lint.error?.message ??
              "shellcheck failed: " + lint.status + " " + lint.signal,
          );
        if (lint.status !== 0) throw Error(lint.stdout + lint.stderr);
      }
    } catch (error) {
      if (error instanceof ToolExecutionError) throw error;
      report("INVALID_CONFIGURATION", local, String(error));
    }
  }
  const configPath = join(root, "tsconfig.json");
  const sources = files.filter((path) => /\.[cm]?[jt]sx?$/.test(path));
  if (sources.length) {
    if (!existsSync(configPath))
      report(
        "MISSING_ANALYSIS_CONFIG",
        "tsconfig.json",
        "source files require an analysis configuration",
      );
    else {
      const read = ts.readConfigFile(configPath, ts.sys.readFile);
      const config = ts.parseJsonConfigFileContent(read.config, ts.sys, root);
      for (const error of [read.error, ...config.errors].filter(
        (x): x is ts.Diagnostic => !!x,
      )) {
        report(
          "INVALID_ANALYSIS_CONFIG",
          "tsconfig.json",
          ts.flattenDiagnosticMessageText(error.messageText, "\n"),
        );
      }
      const covered = new Set(config.fileNames.map((path) => resolve(path)));
      for (const path of sources)
        if (!covered.has(path))
          report(
            "UNANALYZED_SOURCE",
            relative(root, path),
            "not included in TypeScript analysis",
          );
      if (
        config.options.noCheck ||
        !config.options.strict ||
        [
          "strictNullChecks",
          "strictFunctionTypes",
          "strictBindCallApply",
          "strictPropertyInitialization",
          "strictBuiltinIteratorReturn",
          "noImplicitAny",
          "noImplicitThis",
          "alwaysStrict",
          "useUnknownInCatchVariables",
        ].some((key) => config.options[key] === false)
      )
        report(
          "WEAKENED_ANALYSIS",
          "tsconfig.json",
          "strict analysis is required; noCheck is forbidden",
        );
      if (
        sources.some((path) => /\.[cm]?jsx?$/.test(path)) &&
        !config.options.checkJs
      )
        report(
          "WEAKENED_ANALYSIS",
          "tsconfig.json",
          "JavaScript sources require checkJs",
        );
    }
  }
  for (const path of sources) {
    const text = readFileSync(path, "utf8");
    const source = ts.createSourceFile(
      path,
      text,
      ts.ScriptTarget.Latest,
      true,
    );
    const comments = new Map<number, ts.CommentRange>();
    const jsxTextRanges: Array<{ start: number; end: number }> = [];
    function visit(node: ts.Node): void {
      if (ts.isJsxText(node))
        jsxTextRanges.push({ start: node.pos, end: node.end });
      for (const range of [
        ...(ts.getLeadingCommentRanges(text, node.pos) ?? []),
        ...(ts.getTrailingCommentRanges(text, node.end) ?? []),
      ])
        comments.set(range.pos, range);
      for (const child of node.getChildren(source)) visit(child);
    }
    visit(source);
    for (const range of comments.values()) {
      // JSX text can contain /* ... */ as ordinary text, not as a comment.
      if (
        jsxTextRanges.some(
          ({ start, end }) => range.pos >= start && range.end <= end,
        )
      ) continue;
      if (
        /@ts-(?:nocheck|ignore|expect-error)\b/.test(
          text.slice(range.pos, range.end),
        )
      ) {
        report(
          "ANALYSIS_SUPPRESSION",
          relative(root, path),
          "source-level TypeScript suppression requires contract revision",
        );
      }
    }
  }
  for (const path of files.filter((path) => path.endsWith(".md"))) {
    if (basename(path) === "SKILL.md") {
      const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(
        readFileSync(path, "utf8"),
      );
      if (frontmatter) {
        const document = parseDocument(frontmatter[1]);
        if (document.errors.length)
          report(
            "INVALID_SKILL_METADATA",
            relative(root, path),
            document.errors.map((error) => error.message).join("; "),
          );
        else {
          const value = document.toJSON();
          const dependencies = value?.metadata?.["requires-skills"];
          if (dependencies !== undefined) {
            if (
              typeof dependencies !== "string" ||
              !/^[a-z0-9-]+(?: [a-z0-9-]+)*$/.test(dependencies)
            )
              report(
                "INVALID_SKILL_METADATA",
                relative(root, path),
                "requires-skills must contain space-separated skill names",
              );
            else
              for (const dependency of dependencies.split(" ")) {
                if (
                  !existsSync(
                    join(dirname(dirname(path)), dependency, "SKILL.md"),
                  )
                )
                  report(
                    "MISSING_SKILL_DEPENDENCY",
                    relative(root, path),
                    dependency,
                  );
              }
          }
        }
      }
    }
    type Node = { type: string; url?: string; children?: Node[] };
    function visit(node: Node) {
      if (node.url && ["link", "image", "definition"].includes(node.type)) {
        const href = node.url;
        if (!/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(href)) {
          try {
            const target = decodeURIComponent(href.split(/[?#]/)[0]);
            if (target && !existsSync(resolve(dirname(path), target)))
              report("BROKEN_REFERENCE", relative(root, path), href);
          } catch {
            report("BROKEN_REFERENCE", relative(root, path), href);
          }
        }
      }
      for (const child of node.children ?? []) visit(child);
    }
    visit(fromMarkdown(readFileSync(path, "utf8")));
  }
  inspectAuthoredReferences(root, files, report);
  return findings;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const findings = inspect(process.argv[2] ?? ".");
    for (const finding of findings) console.error(JSON.stringify(finding));
    for (const code of new Set(findings.map((x) => x.code)))
      console.error(code);
    console.log(
      JSON.stringify({
        status: findings.length ? "FAIL" : "PASS",
        checks: [
          "file-classification",
          "configuration-syntax",
          "typescript-scope",
          "typescript-suppressions",
          "local-markdown-links",
          "authored-skill-references",
        ],
        findings: findings.length,
      }),
    );
    process.exitCode = findings.length ? 1 : 0;
  } catch (error) {
    console.error(String(error));
    process.exitCode = 2;
  }
}
