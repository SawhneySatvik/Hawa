import { createClient } from "redis";
let pending;
export async function cacheClient() {
  if (!process.env.REDIS_URL) return null;
  if (!pending) {
    const client = createClient({
      url: process.env.REDIS_URL,
      socket: { connectTimeout: 800, reconnectStrategy: false },
      disableOfflineQueue: true,
    });
    client.on("error", () => {});
    client.on("end", () => {
      pending = undefined;
    });
    pending = client
      .connect()
      .then(() => client)
      .catch(() => {
        pending = undefined;
        return null;
      });
  }
  return pending;
}
export async function withQuota(key, limit, seconds) {
  const db = await cacheClient();
  if (!db) return null;
  try {
    const count = await db.eval(
      "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n",
      { keys: ["hawa:quota:" + key], arguments: [String(seconds)] },
    );
    return Number(count) <= limit;
  } catch {
    return null;
  }
}
