const RATE_LIMIT_STORE = new Map();
const WINDOW_MS = 3000;
const MAX_REQUESTS = 5;

function rateLimitMiddleware(ctx, next) {
  if (!ctx.from) return next();
  const userId = ctx.from.id;
  const now = Date.now();

  if (!RATE_LIMIT_STORE.has(userId)) {
    RATE_LIMIT_STORE.set(userId, []);
  }

  const timestamps = RATE_LIMIT_STORE.get(userId).filter(t => now - t < WINDOW_MS);

  if (timestamps.length >= MAX_REQUESTS) {
    return ctx.reply('⏳ يرجى الانتظار قليلاً قبل إرسال طلب آخر.');
  }

  timestamps.push(now);
  RATE_LIMIT_STORE.set(userId, timestamps);

  return next();
}

// Clean up old entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [userId, timestamps] of RATE_LIMIT_STORE) {
    const filtered = timestamps.filter(t => now - t < WINDOW_MS);
    if (filtered.length === 0) {
      RATE_LIMIT_STORE.delete(userId);
    } else {
      RATE_LIMIT_STORE.set(userId, filtered);
    }
  }
}, 60000);

module.exports = { rateLimitMiddleware };
