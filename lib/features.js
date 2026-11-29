// Vercel deployments opt in after their backing services are connected.
export function features(env = process.env) {
  return {
    voice:
      env.HAWA_ENABLE_VOICE === "1" ||
      (!env.VERCEL && env.HAWA_ENABLE_VOICE !== "0"),
    sharedLinks:
      env.HAWA_ENABLE_SHARED_LINKS === "1" ||
      (!env.VERCEL && env.HAWA_ENABLE_SHARED_LINKS !== "0"),
  };
}
