#!/usr/bin/env node
/**
 * Coordinator-integrated parallel git worktree manager for Aika Viestin.
 *
 * Lease manifests are stored in <git-common-dir>/wt-leases/<slug>.json so
 * untracked metadata never pollutes any worktree's `git status`.
 *
 * Safety boundary: this script NEVER runs `git push`, `git tag`, or any AWS/CDK
 * mutation. Pushing to `origin main` remains gated by explicit `GO!`.
 */

import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;

const PROTECTED_SHARED_PATHS = [
  "AGENTS.md",
  "README.md",
  "package.json",
  "package-lock.json",
  "cdk/package.json",
  "cdk/package-lock.json",
  "cdk/cdk.context.json",
  "docs/KNOWLEDGE_BANK.md",
  "docs/DEVELOPMENT.md",
  "docs/ORCHESTRATION.md",
  "docs/carbon_mental_map.md",
];

function die(message, code = 1) {
  console.error(`wt: ${message}`);
  process.exit(code);
}

function git(args, cwd = process.cwd(), options = {}) {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      ...options,
    }).trimEnd();
  } catch (err) {
    if (options.allowFailure) return null;
    const stderr = err?.stderr ? String(err.stderr).trim() : String(err);
    die(`git ${args.join(" ")} failed:\n${stderr}`);
  }
}

function runInherited(cmd, args, cwd) {
  const result = spawnSync(cmd, args, {
    cwd,
    stdio: "inherit",
    env: process.env,
  });
  if (result.status !== 0) {
    die(
      `command failed (${result.status ?? "signal"}): ${cmd} ${args.join(" ")}`,
    );
  }
}

function getRepoContext() {
  const topLevel = git(["rev-parse", "--show-toplevel"]);
  const commonDirRaw = git(["rev-parse", "--git-common-dir"]);
  const commonDir = path.resolve(topLevel, commonDirRaw);
  const worktrees = parseWorktrees(git(["worktree", "list", "--porcelain"]));
  const primaryRoot = worktrees[0]?.path ?? topLevel;
  const leasesDir = path.join(commonDir, "wt-leases");
  const worktreesRoot = path.join(primaryRoot, ".worktrees");
  return {
    topLevel,
    primaryRoot,
    commonDir,
    leasesDir,
    worktreesRoot,
    worktrees,
  };
}

function parseWorktrees(porcelain) {
  const entries = [];
  let current = null;
  for (const line of porcelain.split("\n")) {
    if (!line.trim()) {
      if (current) entries.push(current);
      current = null;
      continue;
    }
    const spaceIdx = line.indexOf(" ");
    const key = spaceIdx === -1 ? line : line.slice(0, spaceIdx);
    const val = spaceIdx === -1 ? "" : line.slice(spaceIdx + 1);
    if (key === "worktree") {
      current = { path: val, head: "", branch: null, detached: false };
    } else if (current) {
      if (key === "HEAD") current.head = val;
      else if (key === "branch")
        current.branch = val.replace(/^refs\/heads\//, "");
      else if (key === "detached") current.detached = true;
    }
  }
  if (current) entries.push(current);
  return entries;
}

function ensureLeasesDir(leasesDir) {
  fs.mkdirSync(leasesDir, { recursive: true });
}

function leaseFile(leasesDir, slug) {
  return path.join(leasesDir, `${slug}.json`);
}

function loadLease(leasesDir, slug) {
  const file = leaseFile(leasesDir, slug);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function loadAllLeases(leasesDir) {
  if (!fs.existsSync(leasesDir)) return [];
  return fs
    .readdirSync(leasesDir)
    .filter((name) => name.endsWith(".json"))
    .map((name) =>
      JSON.parse(fs.readFileSync(path.join(leasesDir, name), "utf8")),
    );
}

function saveLease(leasesDir, lease) {
  ensureLeasesDir(leasesDir);
  fs.writeFileSync(
    leaseFile(leasesDir, lease.slug),
    `${JSON.stringify(lease, null, 2)}\n`,
    "utf8",
  );
}

function removeLease(leasesDir, slug) {
  const file = leaseFile(leasesDir, slug);
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

function normalizeScopePattern(raw) {
  const cleaned = raw.trim().replace(/^\.\//, "").replace(/\\/g, "/");
  if (!cleaned) return "";
  return cleaned;
}

function globToRegExp(pattern) {
  const normalized = normalizeScopePattern(pattern);
  const effective = normalized.endsWith("/") ? `${normalized}**` : normalized;
  let re = "^";
  for (let i = 0; i < effective.length; i++) {
    const ch = effective[i];
    if (ch === "*") {
      if (effective[i + 1] === "*") {
        if (effective[i + 2] === "/") {
          re += "(?:.*/)?";
          i += 2;
        } else {
          re += ".*";
          i += 1;
        }
      } else {
        re += "[^/]*";
      }
    } else if (ch === "?") {
      re += "[^/]";
    } else if (".+^${}()|[]\\".includes(ch)) {
      re += `\\${ch}`;
    } else {
      re += ch;
    }
  }
  re += "$";
  return new RegExp(re);
}

function matchesPattern(filePath, pattern) {
  const cleanFile = normalizeScopePattern(filePath);
  const cleanPat = normalizeScopePattern(pattern);
  if (!cleanPat) return false;
  if (cleanFile === cleanPat) return true;
  if (cleanPat.endsWith("/") && cleanFile.startsWith(cleanPat)) return true;
  if (!cleanPat.includes("*") && !cleanPat.includes("?")) {
    return cleanFile.startsWith(`${cleanPat}/`);
  }
  return globToRegExp(cleanPat).test(cleanFile);
}

function patternBasePrefix(pattern) {
  const clean = normalizeScopePattern(pattern);
  const wildcardIdx = clean.search(/[*?]/);
  const raw = wildcardIdx === -1 ? clean : clean.slice(0, wildcardIdx);
  return raw.replace(/\/+$/, "");
}

function scopesOverlap(patA, patB) {
  const a = normalizeScopePattern(patA);
  const b = normalizeScopePattern(patB);
  if (!a || !b) return false;
  if (a === b) return true;
  if (matchesPattern(a, b) || matchesPattern(b, a)) return true;
  const prefA = patternBasePrefix(a);
  const prefB = patternBasePrefix(b);
  if (!prefA || !prefB) return true;
  if (prefA === prefB) return true;
  if (prefA.startsWith(`${prefB}/`) || prefB.startsWith(`${prefA}/`))
    return true;
  return false;
}

function parseFlags(argv) {
  const positionals = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      positionals.push(arg);
      continue;
    }
    const eq = arg.indexOf("=");
    if (eq !== -1) {
      flags[arg.slice(2, eq)] = arg.slice(eq + 1);
    } else {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        flags[key] = next;
        i += 1;
      } else {
        flags[key] = true;
      }
    }
  }
  return { positionals, flags };
}

function validateSlug(slug) {
  if (!slug || !SLUG_RE.test(slug)) {
    die(
      `invalid slug "${slug ?? ""}". Use lowercase letters, digits, and hyphens (e.g. f02-number-input).`,
    );
  }
}

function getWorktreeDirtyFiles(wtPath) {
  const status = git(["status", "--porcelain", "-uall"], wtPath);
  if (!status) return [];
  return status
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const rawPath = line.slice(3).trim();
      const arrow = rawPath.lastIndexOf(" -> ");
      return arrow === -1 ? rawPath : rawPath.slice(arrow + 4);
    });
}

function getTouchedFiles(wtPath, baseSha) {
  const committedRaw = git(
    ["diff", "--name-only", `${baseSha}...HEAD`],
    wtPath,
    {
      allowFailure: true,
    },
  );
  const committed = committedRaw
    ? committedRaw.split("\n").filter(Boolean)
    : [];
  const dirty = getWorktreeDirtyFiles(wtPath);
  return [...new Set([...committed, ...dirty])].sort();
}

function cmdCreate(positionals, flags) {
  const slug = positionals[0];
  validateSlug(slug);
  const ctx = getRepoContext();
  const branch = `wt/${slug}`;
  const wtPath = path.join(ctx.worktreesRoot, slug);
  const baseRef = typeof flags.base === "string" ? flags.base : "HEAD";
  const title = typeof flags.title === "string" ? flags.title : "";
  const allowShared = Boolean(flags["allow-shared"]);
  const force = Boolean(flags.force);
  const scope =
    typeof flags.scope === "string"
      ? flags.scope.split(",").map(normalizeScopePattern).filter(Boolean)
      : [];

  if (fs.existsSync(wtPath)) {
    die(`worktree path already exists: ${wtPath}`);
  }
  if (
    git(
      ["show-ref", "--verify", "--quiet", `refs/heads/${branch}`],
      ctx.primaryRoot,
      { allowFailure: true },
    ) !== null
  ) {
    die(
      `branch "${branch}" already exists. Clean it or choose a different slug.`,
    );
  }

  if (!allowShared) {
    const protectedHits = scope.filter((pat) =>
      PROTECTED_SHARED_PATHS.some((shared) => scopesOverlap(pat, shared)),
    );
    if (protectedHits.length > 0) {
      die(
        `scope overlaps Coordinator-only shared files (${protectedHits.join(", ")}). Pass --allow-shared only when explicitly leasing shared files.`,
      );
    }
  }

  const activePaths = new Set(ctx.worktrees.map((w) => w.path));
  const activeLeases = loadAllLeases(ctx.leasesDir).filter((l) =>
    activePaths.has(l.path),
  );
  if (!force && scope.length > 0) {
    const conflicts = [];
    for (const existing of activeLeases) {
      for (const patA of scope) {
        for (const patB of existing.scope ?? []) {
          if (scopesOverlap(patA, patB)) {
            conflicts.push(`${existing.slug} (${patA} <-> ${patB})`);
          }
        }
      }
    }
    if (conflicts.length > 0) {
      die(
        `write-scope lease conflict with active worktree(s):\n  - ${conflicts.join("\n  - ")}\nNarrow the --scope or serialize these tasks.`,
      );
    }
  }

  const baseSha = git(["rev-parse", baseRef], ctx.primaryRoot);
  fs.mkdirSync(ctx.worktreesRoot, { recursive: true });
  git(["worktree", "add", "-b", branch, wtPath, baseSha], ctx.primaryRoot);

  const lease = {
    slug,
    branch,
    path: wtPath,
    baseRef,
    baseSha,
    createdAt: new Date().toISOString(),
    title,
    scope,
    allowShared,
  };
  saveLease(ctx.leasesDir, lease);

  console.log(`Created worktree ${slug}`);
  console.log(`  path:   ${wtPath}`);
  console.log(`  branch: ${branch} (base ${baseSha.slice(0, 7)})`);
  console.log(
    `  scope:  ${scope.length ? scope.join(", ") : "(unrestricted — set --scope for parallel runs)"}`,
  );

  if (flags.bootstrap) {
    cmdBootstrap([slug], flags);
  }
}

function cmdBootstrap(positionals, flags) {
  const slug = positionals[0];
  validateSlug(slug);
  const ctx = getRepoContext();
  const lease = loadLease(ctx.leasesDir, slug);
  const wtPath = lease?.path ?? path.join(ctx.worktreesRoot, slug);
  if (!fs.existsSync(wtPath)) {
    die(`worktree not found: ${wtPath}`);
  }
  console.log(`Bootstrapping dependencies in ${wtPath} ...`);
  runInherited("npm", ["ci"], wtPath);
  if (!flags["no-cdk"]) {
    runInherited("npm", ["--prefix", "cdk", "ci"], wtPath);
  }
  console.log(`Bootstrap complete for ${slug}.`);
}

function cmdList(flags) {
  const ctx = getRepoContext();
  const leases = new Map(loadAllLeases(ctx.leasesDir).map((l) => [l.path, l]));
  const rows = ctx.worktrees.map((wt) => {
    const lease = leases.get(wt.path);
    const dirtyCount = getWorktreeDirtyFiles(wt.path).length;
    return {
      slug:
        lease?.slug ??
        (wt.path === ctx.primaryRoot ? "(primary)" : path.basename(wt.path)),
      branch: wt.branch ?? "(detached)",
      head: wt.head.slice(0, 7),
      state: dirtyCount === 0 ? "clean" : `dirty(${dirtyCount})`,
      scope: lease?.scope ?? [],
      title: lease?.title ?? "",
      path: wt.path,
    };
  });

  if (flags.json) {
    console.log(JSON.stringify(rows, null, 2));
    return;
  }

  for (const row of rows) {
    const scopeStr = row.scope.length ? ` scope=[${row.scope.join(", ")}]` : "";
    const titleStr = row.title ? ` "${row.title}"` : "";
    console.log(
      `${row.slug.padEnd(20)} ${row.branch.padEnd(24)} ${row.head} ${row.state.padEnd(10)}${scopeStr}${titleStr}`,
    );
  }
}

function auditSingle(ctx, slug) {
  validateSlug(slug);
  const lease = loadLease(ctx.leasesDir, slug);
  if (!lease) {
    die(
      `no lease registered for "${slug}". Create worktrees via "npm run wt -- create".`,
    );
  }
  if (!fs.existsSync(lease.path)) {
    die(`worktree directory missing for "${slug}": ${lease.path}`);
  }
  const touched = getTouchedFiles(lease.path, lease.baseSha);
  const violations = [];

  for (const file of touched) {
    if (lease.scope.length > 0) {
      const inLease = lease.scope.some((pat) => matchesPattern(file, pat));
      if (!inLease) {
        violations.push(
          `${file} (outside leased scope: ${lease.scope.join(", ")})`,
        );
        continue;
      }
    }
    if (!lease.allowShared && PROTECTED_SHARED_PATHS.includes(file)) {
      const explicitlyLeased = lease.scope.some((pat) =>
        matchesPattern(file, pat),
      );
      if (!explicitlyLeased) {
        violations.push(`${file} (Coordinator-only shared file)`);
      }
    }
  }

  return { lease, touched, violations };
}

function cmdAudit(positionals) {
  const ctx = getRepoContext();
  const activePaths = new Set(ctx.worktrees.map((w) => w.path));
  const slugs = positionals[0]
    ? [positionals[0]]
    : loadAllLeases(ctx.leasesDir)
        .filter((l) => activePaths.has(l.path))
        .map((l) => l.slug);

  if (slugs.length === 0) {
    console.log("No active leased worktrees to audit.");
    return;
  }

  let hasError = false;
  for (const slug of slugs) {
    const { touched, violations } = auditSingle(ctx, slug);
    if (violations.length > 0) {
      hasError = true;
      console.error(`FAIL ${slug}: ${violations.length} scope violation(s)`);
      for (const v of violations) console.error(`  - ${v}`);
    } else {
      console.log(`OK   ${slug}: ${touched.length} file(s) within lease`);
    }
  }
  if (hasError) process.exit(1);
}

function cmdVerify(positionals) {
  const slug = positionals[0];
  validateSlug(slug);
  const ctx = getRepoContext();
  const { lease, violations } = auditSingle(ctx, slug);
  if (violations.length > 0) {
    console.error(`Scope audit failed for ${slug}:`);
    for (const v of violations) console.error(`  - ${v}`);
    process.exit(1);
  }
  if (!fs.existsSync(path.join(lease.path, "node_modules"))) {
    die(
      `node_modules missing in ${lease.path}. Run: npm run wt -- bootstrap ${slug}`,
    );
  }
  console.log(`Scope audit OK for ${slug}. Running npm run verify ...`);
  runInherited("npm", ["run", "verify"], lease.path);
}

function cmdIntegrate(positionals, flags) {
  const slug = positionals[0];
  validateSlug(slug);
  const ctx = getRepoContext();
  if (ctx.topLevel !== ctx.primaryRoot) {
    die(
      `integrate must be run from the primary repository root (${ctx.primaryRoot}).`,
    );
  }
  const primaryBranch = git(
    ["rev-parse", "--abbrev-ref", "HEAD"],
    ctx.primaryRoot,
  );
  if (primaryBranch !== "main") {
    die(`primary worktree must be on "main" (currently "${primaryBranch}").`);
  }
  if (getWorktreeDirtyFiles(ctx.primaryRoot).length > 0) {
    die(
      `primary "main" worktree has uncommitted changes. Commit or stash before integrating.`,
    );
  }

  const { lease, violations } = auditSingle(ctx, slug);
  if (violations.length > 0) {
    console.error(`Refusing to integrate ${slug}; scope audit failed:`);
    for (const v of violations) console.error(`  - ${v}`);
    process.exit(1);
  }

  const workerDirty = getWorktreeDirtyFiles(lease.path);
  if (workerDirty.length > 0) {
    die(
      `worktree "${slug}" has uncommitted changes (${workerDirty.join(", ")}). Commit them on ${lease.branch} first.`,
    );
  }

  const aheadCount = Number(
    git(["rev-list", "--count", `main..${lease.branch}`], ctx.primaryRoot),
  );
  if (aheadCount === 0) {
    console.log(
      `Branch ${lease.branch} has no commits ahead of main. Nothing to integrate.`,
    );
    return;
  }

  console.log(`Rebasing ${lease.branch} onto main ...`);
  const rebase = spawnSync("git", ["rebase", "main"], {
    cwd: lease.path,
    stdio: "inherit",
  });
  if (rebase.status !== 0) {
    spawnSync("git", ["rebase", "--abort"], {
      cwd: lease.path,
      stdio: "inherit",
    });
    die(
      `rebase conflict while integrating ${slug}. Rebase aborted cleanly; resolve inside ${lease.path}.`,
    );
  }

  if (!fs.existsSync(path.join(lease.path, "node_modules"))) {
    die(
      `node_modules missing in ${lease.path}. Run: npm run wt -- bootstrap ${slug}`,
    );
  }
  console.log(`Running full verify in rebased worktree ${slug} ...`);
  runInherited("npm", ["run", "verify"], lease.path);

  const mergeArgs = flags["no-ff"]
    ? [
        "merge",
        "--no-ff",
        lease.branch,
        "-m",
        `merge: integrate ${lease.branch}`,
      ]
    : ["merge", "--ff-only", lease.branch];
  console.log(`Integrating ${lease.branch} into main ...`);
  runInherited("git", mergeArgs, ctx.primaryRoot);

  const integratedHead = git(["rev-parse", "--short", "HEAD"], ctx.primaryRoot);
  if (!flags.keep) {
    cmdClean([slug], {});
  }
  console.log(
    `Integrated ${slug} into local main at ${integratedHead}. Remote push remains gated by explicit GO!.`,
  );
}

function cmdClean(positionals, flags) {
  const ctx = getRepoContext();
  if (flags.prune) {
    git(["worktree", "prune"], ctx.primaryRoot);
    const activePaths = new Set(
      parseWorktrees(
        git(["worktree", "list", "--porcelain"], ctx.primaryRoot),
      ).map((w) => w.path),
    );
    let pruned = 0;
    for (const lease of loadAllLeases(ctx.leasesDir)) {
      if (!activePaths.has(lease.path)) {
        removeLease(ctx.leasesDir, lease.slug);
        pruned += 1;
      }
    }
    console.log(`Pruned worktree metadata and ${pruned} orphaned lease(s).`);
    return;
  }

  const slug = positionals[0];
  validateSlug(slug);
  const lease = loadLease(ctx.leasesDir, slug);
  const wtPath = lease?.path ?? path.join(ctx.worktreesRoot, slug);
  const branch = lease?.branch ?? `wt/${slug}`;

  if (fs.existsSync(wtPath)) {
    const rmArgs = ["worktree", "remove"];
    if (flags.force) rmArgs.push("--force");
    rmArgs.push(wtPath);
    git(rmArgs, ctx.primaryRoot);
  }
  removeLease(ctx.leasesDir, slug);

  const branchExists =
    git(
      ["show-ref", "--verify", "--quiet", `refs/heads/${branch}`],
      ctx.primaryRoot,
      {
        allowFailure: true,
      },
    ) !== null;
  if (branchExists) {
    const delFlag = flags.force ? "-D" : "-d";
    const res = git(["branch", delFlag, branch], ctx.primaryRoot, {
      allowFailure: true,
    });
    if (res === null) {
      console.warn(
        `Worktree removed, but branch "${branch}" is unmerged and kept. Use --force to delete it.`,
      );
    }
  }
  console.log(`Cleaned worktree ${slug}.`);
}

function printHelp() {
  console.log(`Usage: npm run wt -- <command> [args]

Commands:
  create <slug> [--base <ref>] [--scope <p1,p2>] [--title "..."] [--bootstrap] [--no-cdk] [--allow-shared] [--force]
      Create .worktrees/<slug> on branch wt/<slug> with an exclusive write-scope lease.
  bootstrap <slug> [--no-cdk]
      Install isolated root + CDK node_modules inside .worktrees/<slug> via npm ci.
  list [--json]
      List active worktrees, branches, dirty state, and write-scope leases.
  audit [<slug>]
      Verify committed and uncommitted changes stay within the registered lease.
  verify <slug>
      Run lease audit followed by npm run verify inside .worktrees/<slug>.
  integrate <slug> [--no-ff] [--keep]
      Coordinator gate: audit, rebase onto main, run npm run verify, integrate into local main.
  clean <slug> [--force] | clean --prune
      Remove worktree, lease file, and merged wt/<slug> branch.
`);
}

const [command, ...rest] = process.argv.slice(2);
const { positionals, flags } = parseFlags(rest);

switch (command) {
  case "create":
    cmdCreate(positionals, flags);
    break;
  case "bootstrap":
    cmdBootstrap(positionals, flags);
    break;
  case "list":
    cmdList(flags);
    break;
  case "audit":
    cmdAudit(positionals);
    break;
  case "verify":
    cmdVerify(positionals);
    break;
  case "integrate":
    cmdIntegrate(positionals, flags);
    break;
  case "clean":
    cmdClean(positionals, flags);
    break;
  case "-h":
  case "--help":
  case undefined:
    printHelp();
    break;
  default:
    die(`unknown command "${command}". Run "npm run wt -- --help".`);
}
