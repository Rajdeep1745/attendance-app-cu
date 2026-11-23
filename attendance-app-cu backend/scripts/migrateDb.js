require("dotenv").config();
const db = require("../config/db");
const runMigrations = require("./migrations");

async function migrate() {
  const client = await db.pool.connect();
  try {
    await runMigrations(client);
  } finally {
    client.release();
    await db.pool.end();
  }
}

migrate().catch((error) => {
  console.error(
    "Migration failed; changes were rolled back:",
    error.message || error.code || "Database connection unavailable",
  );
  process.exitCode = 1;
});
