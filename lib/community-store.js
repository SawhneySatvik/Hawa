import { createClient } from "@libsql/client/web";
import { mkdir } from "node:fs/promises";
import { randomBytes } from "node:crypto";
let pending;
export function openCommunityStore() {
  if (!pending)
    pending = initialise().catch((e) => {
      pending = undefined;
      throw e;
    });
  return pending;
}
async function initialise() {
  let url = process.env.TURSO_DATABASE_URL;
  if (!url) {
    if (process.env.VERCEL) throw Error("Supply a durable database URL");
    await mkdir(".hawa-data", { recursive: true, mode: 0o700 });
    url = "file:.hawa-data/community.db";
  }
  const db = url.startsWith("file:")
    ? await openSqlite(url.slice(5))
    : createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
  await db.batch(
    [
      "CREATE TABLE IF NOT EXISTS briefs (id TEXT PRIMARY KEY, city TEXT NOT NULL, audience TEXT NOT NULL, body TEXT NOT NULL, created INTEGER NOT NULL, expires INTEGER NOT NULL)",
      "CREATE INDEX IF NOT EXISTS brief_expiry ON briefs(expires)",
      "CREATE TABLE IF NOT EXISTS acknowledgements (brief_id TEXT NOT NULL, visitor TEXT NOT NULL, PRIMARY KEY(brief_id,visitor))",
    ],
    "write",
  );
  return db;
}
export async function createBrief(
  db,
  { city, audience, body },
  now = Date.now(),
) {
  const id = randomBytes(18).toString("base64url"),
    expires = now + 7 * 86400000;
  const results = await db.batch(
    [
      {
        sql: "DELETE FROM acknowledgements WHERE brief_id IN (SELECT id FROM briefs WHERE expires <= ?)",
        args: [now],
      },
      { sql: "DELETE FROM briefs WHERE expires <= ?", args: [now] },
      {
        sql: "INSERT INTO briefs SELECT ?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM briefs WHERE created >= ?) < 200",
        args: [id, city, audience, body, now, expires, now - 3600000],
      },
    ],
    "write",
  );
  return results[2].rowsAffected ? { id, expires } : null;
}
export async function getBrief(db, id, visitor, ack = false, now = Date.now()) {
  const query = {
    sql: "SELECT id,city,audience,body,created,expires,(SELECT COUNT(*) FROM acknowledgements WHERE brief_id=b.id) AS acknowledgements,EXISTS(SELECT 1 FROM acknowledgements WHERE brief_id=b.id AND visitor=?) AS acknowledged FROM briefs b WHERE id=? AND expires>?",
    args: [visitor, id, now],
  };
  if (!ack) return (await db.execute(query)).rows[0];
  const res = await db.batch(
    [
      {
        sql: "INSERT OR IGNORE INTO acknowledgements SELECT id,? FROM briefs WHERE id=? AND expires>?",
        args: [visitor, id, now],
      },
      query,
    ],
    "write",
  );
  return res[1].rows[0];
}

async function openSqlite(filename) {
  const { DatabaseSync } = await import("node:sqlite");
  const sqlite = new DatabaseSync(filename);
  sqlite.exec("PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000");
  function execute(statement) {
    const { sql, args = [] } =
      typeof statement === "string" ? { sql: statement } : statement;
    const query = sqlite.prepare(sql);
    if (query.columns().length) return { rows: query.all(...args) };
    return { rows: [], rowsAffected: query.run(...args).changes };
  }
  return {
    execute,
    close: () => sqlite.close(),
    batch(statements) {
      sqlite.exec("BEGIN IMMEDIATE");
      try {
        const results = statements.map(execute);
        sqlite.exec("COMMIT");
        return results;
      } catch (e) {
        sqlite.exec("ROLLBACK");
        throw e;
      }
    },
  };
}
