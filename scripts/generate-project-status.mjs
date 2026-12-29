import { readFile, writeFile } from "node:fs/promises";

const trackerPath = new URL("../docs/PHASE_TRACKER.md", import.meta.url);
const statusPath = new URL("../docs/PROJECT_STATUS.md", import.meta.url);
const checkOnly = process.argv.includes("--check");

const tracker = await readFile(trackerPath, "utf8");
const lines = tracker.split(/\r?\n/);
const phases = [];
let current = null;

for (const line of lines) {
  const heading = line.match(/^## (Phase \d+ — .+)$/);
  if (heading) {
    if (current) phases.push(current);
    current = { title: heading[1], total: 0, done: 0 };
    continue;
  }

  if (current) {
    const task = line.match(/^\s*- \[([ xX])\] /);
    if (task) {
      current.total += 1;
      if (task[1].toLowerCase() === "x") current.done += 1;
    }
  }
}
if (current) phases.push(current);

if (phases.length === 0) {
  throw new Error("No phase headings found in docs/PHASE_TRACKER.md");
}

const statusOf = (phase) => {
  if (phase.total > 0 && phase.done === phase.total) return "Complete";
  if (phase.done > 0) return "In progress";
  return "Not started";
};

const totalTasks = phases.reduce((sum, phase) => sum + phase.total, 0);
const completedTasks = phases.reduce((sum, phase) => sum + phase.done, 0);
const focusMatch = tracker.match(/^<!-- current-focus: (.+) -->$/m);
const currentPhase = focusMatch?.[1] ?? phases.find((phase) => statusOf(phase) !== "Complete")?.title ?? "All tracked phases complete";
const generatedAt = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

const table = phases.map((phase) => {
  const label = phase.title.replace(/^Phase /, "");
  return `| ${label} | ${statusOf(phase)} | ${phase.done} / ${phase.total} |`;
});

const output = `# CARTIVA — Project Status

> This file is generated from [PHASE_TRACKER.md](PHASE_TRACKER.md) by scripts/generate-project-status.mjs. Do not edit it manually.

**Last generated:** ${generatedAt}  
**Current focus:** ${currentPhase}  
**Overall verified tasks:** ${completedTasks} / ${totalTasks} (${totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0}%)

| Phase | Status | Verified tasks |
|---|---|---:|
${table.join("\n")}

See [Master Blueprint](MASTER_BLUEPRINT.md) for scope and [Definition of Done](DEFINITION_OF_DONE.md) for completion rules.

CI results are available in the repository's GitHub Actions tab. A green CI run does not automatically complete a product phase.
`;

if (checkOnly) {
  const existing = await readFile(statusPath, "utf8").catch(() => "");
  const normalize = (value) => value.replace(/\*\*Last generated:\*\* .+/, "**Last generated:** <generated>").trim();
  if (normalize(existing) !== normalize(output)) {
    console.error("PROJECT_STATUS.md is out of date. Run: node scripts/generate-project-status.mjs");
    process.exitCode = 1;
  } else {
    console.log("PROJECT_STATUS.md is up to date.");
  }
} else {
  await writeFile(statusPath, output, "utf8");
  console.log(`Updated PROJECT_STATUS.md: ${completedTasks}/${totalTasks} verified tasks.`);
}
