import { execFileSync } from "node:child_process";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";

const source = readFileSync(
  new URL("./deploy-release.sh", import.meta.url),
  "utf8",
);

const directories: string[] = [];

afterEach(() => {
  for (const dir of directories.splice(0)) {
    rmSync(dir, { recursive: true, force: true });
  }
});

function rehearse(
  hasTable: boolean,
  applied: boolean,
  contactsApplied = true,
  contactsPresent = false,
) {
  const directory = mkdtempSync(join(tmpdir(), "home-hub-cutover-"));
  directories.push(directory);

  const bin = join(directory, "bin");
  const log = join(directory, "commands.log");
  mkdirSync(bin);
  mkdirSync(join(directory, "scripts"));
  writeFileSync(join(directory, ".env.production"), "");

  const mock = (name: string, body: string) =>
    writeFileSync(
      join(bin, name),
      `#!/usr/bin/env bash\nset -euo pipefail\n${body}\n`,
      { mode: 0o755 },
    );
  mock(
    "git",
    'case "$1" in branch) echo main;; rev-parse) echo test-only;; esac',
  );
  mock("flock", "exit 0");
  mock("curl", 'printf "curl\\n" >> "$TEST_LOG"');
  mock(
    "docker",
    'printf "docker %s\\n" "$*" >> "$TEST_LOG"\ncase "$*" in *public.contacts*) echo "$TEST_CONTACTS_PRESENT";; *to_regclass*) echo "$TEST_TABLE";; *1795533820795*) echo "$TEST_CONTACTS_CUTOVER";; *created_at*) echo "$TEST_CUTOVER";; esac',
  );
  writeFileSync(
    join(directory, "scripts/backup-production-postgres.sh"),
    '#!/usr/bin/env bash\nprintf "backup\\n" >> "$TEST_LOG"\n',
    { mode: 0o755 },
  );

  const script = source
    .replace('"/opt/home-hub"', JSON.stringify(directory))
    .replace(
      '"/tmp/home-hub-production-deploy.lock"',
      JSON.stringify(join(directory, "deploy.lock")),
    );
  execFileSync("bash", ["-c", script], {
    cwd: directory,
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      TEST_LOG: log,
      TEST_TABLE: hasTable ? "t" : "f",
      TEST_CUTOVER: applied ? "f" : "t",
      TEST_CONTACTS_CUTOVER: contactsApplied ? "f" : "t",
      TEST_CONTACTS_PRESENT: contactsPresent ? "t" : "f",
    },
    stdio: "pipe",
  });

  return readFileSync(log, "utf8").trim().split("\n");
}

it("keeps the one-time writer cutover aligned with the actual migration journal", () => {
  const journal = JSON.parse(
    readFileSync(
      new URL(
        "../packages/database/drizzle/meta/_journal.json",
        import.meta.url,
      ),
      "utf8",
    ),
  ) as { entries: { tag: string; when: number }[] };
  const migration = journal.entries.find(
    (entry) => entry.tag === "0053_unified_training",
  );
  expect(migration).toBeDefined();
  expect(source).toContain(`created_at >= ${migration?.when}`);
});

it("stops old writers before dropping Contacts without a dedicated backup", () => {
  const commands = rehearse(true, true, true, true);
  const stop = commands.findIndex((line) =>
    line.endsWith("stop api zero-cache"),
  );
  const migrate = commands.findIndex((line) =>
    line.endsWith("run --rm migrate"),
  );
  expect(stop).toBeGreaterThan(-1);
  expect(migrate).toBeGreaterThan(stop);
  expect(commands).not.toContain("backup");
});

it.each([
  { hasTable: true, applied: false, contactsApplied: true },
  { hasTable: false, applied: false, contactsApplied: false },
  { hasTable: true, applied: true, contactsApplied: true },
  { hasTable: true, applied: true, contactsApplied: false },
  { hasTable: true, applied: false, contactsApplied: false },
])(
  "orders the real deployment script safely without manual approval: %j",
  ({ hasTable, applied, contactsApplied }) => {
    const commands = rehearse(hasTable, applied, contactsApplied);
    const stop = commands.findIndex((line) =>
      line.endsWith("stop api zero-cache"),
    );
    const migrate = commands.findIndex((line) =>
      /run --rm(?: -e HOME_HUB_[A-Z_]+=1)* migrate$/.test(line),
    );
    const backend = commands.findIndex((line) =>
      line.endsWith("up -d --no-build --wait api zero-cache"),
    );
    const web = commands.findIndex((line) =>
      line.endsWith("up -d --no-build --wait web"),
    );
    expect(migrate).toBeGreaterThan(-1);
    expect(backend).toBeGreaterThan(migrate);
    expect(web).toBeGreaterThan(backend);
    expect(
      commands[migrate]?.includes("HOME_HUB_LOGGING_CUTOVER_READY=1"),
    ).toBe(!hasTable || !applied);
    expect(
      commands[migrate]?.includes("HOME_HUB_CONTACTS_CUTOVER_READY=1"),
    ).toBe(!hasTable || !contactsApplied);

    if (hasTable && applied && contactsApplied) {
      expect(stop).toBe(-1);
      // The locked bootstrap takes the routine pre-update backup.
      expect(commands.filter((line) => line === "backup")).toHaveLength(0);
    } else {
      expect(stop).toBeGreaterThan(-1);
      expect(stop).toBeLessThan(migrate);
      expect(commands.lastIndexOf("backup")).toBeGreaterThan(stop);
      expect(commands.lastIndexOf("backup")).toBeLessThan(migrate);
    }
  },
);
