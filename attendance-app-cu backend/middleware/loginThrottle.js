const attempts = new Map();
const windowMs = 15 * 60 * 1000;
const maxAttempts = 15;

// Bounded in-memory throttling for the current single API process.
// Multi-instance deployments should replace this store with a shared one.
module.exports = (req, res, next) => {
  const now = Date.now();
  for (const [key, entry] of attempts) {
    if (entry.resetAt <= now) attempts.delete(key);
  }
  const key = `${req.ip}:${req.baseUrl}`;
  if (!attempts.has(key) && attempts.size >= 10000) {
    attempts.delete(attempts.keys().next().value);
  }
  const entry = attempts.get(key) || { count: 0, resetAt: now + windowMs };
  entry.count += 1;
  attempts.set(key, entry);
  if (entry.count > maxAttempts) {
    res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
    return res
      .status(429)
      .json({ error: "Too many login attempts. Please try again later." });
  }
  next();
};
