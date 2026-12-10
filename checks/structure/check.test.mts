import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";

import { inspect } from "./check.mts";
function project(files: Record<string, string>, fn: (root: string) => void) {
  mkdirSync(".tmp", { recursive: true });
  const root = mkdtempSync(join(process.cwd(), ".tmp", "scope-test-"));
  try {
    for (const [path, value] of Object.entries(files)) {
      mkdirSync(join(root, path, ".."), { recursive: true });
      writeFileSync(join(root, path), value);
    }
    fn(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
test("new source outside include is a gap, even when tsc has other valid inputs", () => {
  project(
    {
      "tsconfig.json":
        '{"compilerOptions":{"strict":true},"include":["src/**/*.mts"]}',
      "src/a.mts": "export {};",
      "tools/b.mts": "export {};",
    },
    (root) =>
      assert.ok(
        inspect(root).some(
          (x) => x.code === "UNANALYZED_SOURCE" && x.path === "tools/b.mts",
        ),
      ),
  );
});
test("whole-tree include covers newly placed source", () => {
  project(
    {
      "tsconfig.json":
        '{"compilerOptions":{"strict":true},"include":["**/*.mts"]}',
      "tools/b.mts": "export {};",
    },
    (root) => assert.deepEqual(inspect(root), []),
  );
});
test("broken local Markdown references fail while URLs and anchors are not local files", () => {
  project(
    {
      "README.md":
        "[missing](skills/missing/SKILL.md) [web](https://example.com) [here](#here)\n\n# Here",
    },
    (root) =>
      assert.deepEqual(
        inspect(root).map((x) => x.code),
        ["BROKEN_REFERENCE"],
      ),
  );
});
test("relative references resolve from the owning document", () => {
  project(
    {
      "skills/a/SKILL.md": "[guide](references/guide.md)",
      "skills/a/references/guide.md": "guide",
    },
    (root) => assert.deepEqual(inspect(root), []),
  );
});
test("strict subflags and source suppressions cannot bypass analysis", () => {
  project(
    {
      "tsconfig.json":
        '{"compilerOptions":{"strict":true,"strictNullChecks":false},"include":["**/*.mts"]}',
      "a.mts": '// @ts-nocheck\nexport const value: number = "bad";',
    },
    (root) => {
      assert.ok(inspect(root).some((x) => x.code === "WEAKENED_ANALYSIS"));
      assert.ok(inspect(root).some((x) => x.code === "ANALYSIS_SUPPRESSION"));
    },
  );
});
test("unknown file kinds require classification", () => {
  project({ "new.py": "print(1)" }, (root) =>
    assert.ok(inspect(root).some((x) => x.code === "UNCLASSIFIED_FILE")),
  );
});
test("reference-style links resolve too", () => {
  project(
    { "README.md": "[guide][missing]\n\n[missing]: absent.md\n" },
    (root) =>
      assert.ok(inspect(root).some((x) => x.code === "BROKEN_REFERENCE")),
  );
});

test("native TypeScript JSONC syntax remains valid", () => {
  project(
    {
      "tsconfig.json":
        '{ // compiler settings\n "compilerOptions": {"strict": true,}, "include":["**/*.mts"], }',
      "a.mts": "export {};",
    },
    (root) => assert.deepEqual(inspect(root), []),
  );
});

test("suppression comments after interpolated templates are detected", () => {
  project(
    {
      "tsconfig.json":
        '{"compilerOptions":{"strict":true},"include":["**/*.mts"]}',
      "a.mts":
        'const label = `item${1}`;\n// @ts-ignore\nconst value: number = "bad";',
    },
    (root) =>
      assert.ok(inspect(root).some((x) => x.code === "ANALYSIS_SUPPRESSION")),
  );
});

test("suppression-looking text inside a template remains ordinary data", () => {
  project(
    {
      "tsconfig.json":
        '{"compilerOptions":{"strict":true},"include":["**/*.mts"]}',
      "a.mts": "const label = `item${1} // @ts-ignore`;",
    },
    (root) => assert.deepEqual(inspect(root), []),
  );
});

test("missing shell tools are execution errors, not invalid configuration", async () => {
  const { spawnSync } = await import("node:child_process");
  const { resolve } = await import("node:path");
  project({ "run.sh": "#!/bin/bash\necho valid\n" }, (root) => {
    const result = spawnSync(
      process.execPath,
      [resolve("checks/structure/check.mts"), root],
      { encoding: "utf8", env: { ...process.env, PATH: "" } },
    );
    assert.equal(result.status, 2, result.stdout + result.stderr);
    assert.doesNotMatch(result.stderr, /INVALID_CONFIGURATION/);
  });
});

test("a single-Skill install must include its declared dependency", () => {
  project(
    {
      "skills/owner/SKILL.md":
        "---\nname: owner\nmetadata:\n  requires-skills: system-quality\n---\nOwner",
    },
    (root) => {
      assert.ok(
        inspect(root).some((x) => x.code === "MISSING_SKILL_DEPENDENCY"),
      );
      mkdirSync(join(root, "skills/system-quality"), { recursive: true });
      writeFileSync(
        join(root, "skills/system-quality/SKILL.md"),
        "---\nname: system-quality\n---\nQuality",
      );
      assert.deepEqual(inspect(root), []);
    },
  );
});

test("JSX text is not a suppression comment, but JSX expression comments are", () => {
  const config =
    '{"compilerOptions":{"strict":true,"jsx":"preserve"},"include":["**/*.tsx"]}';
  project(
    {
      "tsconfig.json": config,
      "view.tsx": "export const view = <div>/* @ts-ignore */</div>;",
    },
    (root) => assert.deepEqual(inspect(root), []),
  );
  project(
    {
      "tsconfig.json": config,
      "view.tsx": "export const view = <div>{/* @ts-ignore */ 1}</div>;",
    },
    (root) =>
      assert.ok(inspect(root).some((x) => x.code === "ANALYSIS_SUPPRESSION")),
  );
});


test("standard skill references reject bare routing, nonportable links, wrong targets and missing anchors", () => {
  project({
    "skills/owner/SKILL.md": "---\nname: owner\n---\nUse \x60peer-skill\x60 for guidance. [peer-skill](../peer-skill/SKILL.md) [peer-skill](references/guide.md) [guide](references/guide.md#missing)",
    "skills/owner/references/guide.md": "# Guide",
    "skills/peer-skill/SKILL.md": "---\nname: peer-skill\n---\n# Peer",
  }, (root) => {
    const codes = inspect(root).map((x) => x.code);
    for (const code of ["UNLINKED_SKILL_REFERENCE", "NONPORTABLE_SKILL_REFERENCE", "WRONG_SKILL_REFERENCE", "MISSING_REFERENCE_ANCHOR"]) assert.ok(codes.includes(code), code);
  });
});
test("standard references preserve packaged links, canonical targets, frontmatter and literal commands", () => {
  project({
    "skills/owner/SKILL.md": "---\nname: owner\ndescription: peer-skill\n---\n[peer-skill](https://github.com/rebuildup/aude-skills/blob/main/skills/peer-skill/SKILL.md) [guide][ref]\n\n[ref]: references/guide.md#guide\n\n\x60\x60\x60sh\nbunx skills add --skill peer-skill\n\x60\x60\x60",
    "skills/owner/references/guide.md": "# Guide",
    "skills/peer-skill/SKILL.md": "---\nname: peer-skill\n---\n# Peer",
  }, (root) => assert.deepEqual(inspect(root), []));
});

test("rejects unauthorized roots and dated plans, permits owned files", () => {
  project({
    "plans/2026-12-05-task.md": "plan",
    "docs/evidence/run.md": "result",
    "docs/2026-12-05-plan.md": "plan",
    "integration/request.md": "test",
    ".reference/clone.md": "scratch",
    "docs/release.md": "release",
    "skills/sample/SKILL.md": "sample",
    ".tmp/runs/attempt/trace.log": "scratch",
  }, (root) => {
    const paths = inspect(root).filter(x => x.code === "INVALID_ARTIFACT_LOCATION").map(x => x.path.replaceAll("\\", "/")).sort();
    assert.deepEqual(paths, [".reference", "docs/2026-12-05-plan.md", "docs/evidence", "integration", "plans"]);
  });
});
