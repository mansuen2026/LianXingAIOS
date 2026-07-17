import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdir, rm } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const output = ".knowledge-test-build";
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

try {
  execFileSync(
    process.execPath,
    [
      "node_modules/typescript/bin/tsc",
      "src/database/Migrations.ts", "src/database/Database.ts",
      "--outDir", output, "--target", "ES2022", "--module", "ESNext",
      "--moduleResolution", "Bundler", "--skipLibCheck",
    ],
    { stdio: "inherit" },
  );
  const migrationUrl = pathToFileURL(`${process.cwd()}/${output}/Migrations.js`).href;
  const { KNOWLEDGE_MIGRATIONS, KNOWLEDGE_SCHEMA_VERSION, runMigrations } = await import(migrationUrl);

  assert.equal(KNOWLEDGE_SCHEMA_VERSION, KNOWLEDGE_MIGRATIONS.at(-1).version);
  assert.equal(new Set(KNOWLEDGE_MIGRATIONS.map((item) => item.version)).size, KNOWLEDGE_MIGRATIONS.length);

  class FakeDatabase {
    versions = [];
    statements = [];
    failOn = null;
    async execute(statement, values = []) {
      if (this.failOn && statement.includes(this.failOn)) throw new Error("simulated migration failure");
      this.statements.push(statement);
      if (statement.includes("INSERT INTO schema_migrations")) this.versions.push(values[0]);
    }
    async select() { return this.versions.map((version) => ({ version })); }
    async transaction(operation) {
      const versions = [...this.versions];
      const statements = [...this.statements];
      try { return await operation(); }
      catch (error) {
        this.versions = versions;
        this.statements = statements;
        throw error;
      }
    }
  }

  const database = new FakeDatabase();
  await runMigrations(database);
  assert.deepEqual(database.versions, [KNOWLEDGE_SCHEMA_VERSION]);
  const statementCount = database.statements.length;
  await runMigrations(database);
  assert.equal(database.statements.length, statementCount + 1, "rerun only checks migration table");

  const failing = new FakeDatabase();
  failing.failOn = "knowledge_messages";
  await assert.rejects(runMigrations(failing), /simulated migration failure/);
  assert.deepEqual(failing.versions, [], "failed migration is not marked applied");

  console.log("Knowledge migration tests passed.");
} finally {
  await rm(output, { recursive: true, force: true });
}
