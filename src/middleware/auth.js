const db = require('../db/queries');
const { USER_STATUS } = require('../config/constants');
const { getBotSetting } = require('../db/queries');
const msg = require('../config/messages');

async function authMiddleware(ctx, next) {
  if (!ctx.from) return next();

  // ✅ FIX: ensure state exists
  ctx.state ??= {};

  const userId = ctx.from.id;
  let user = await db.getUser(userId);

  // New user - will be handled by /start
  if (user.error || !user.data) {
    ctx.state.user = null;
    return next();
  }

  // Check if user is blocked
  if (user.data.status === USER_STATUS.BLOCKED) {
    await ctx.reply(msg.blocked);
    return;
  }

  // Check if bot is disabled (except admins)
  if (!user.data.is_admin) {
    const botEnabled = await getBotSetting('bot_enabled');

    if (botEnabled.data && botEnabled.data.value !== 'true') {
      await ctx.reply(msg.admin.botDisabled);
      return;
    }
  }

  ctx.state.user = user.data;
  return next();
}

function requireAuth(ctx, next) {
  // ✅ FIX: ensure state exists
  ctx.state ??= {};

  if (!ctx.state.user) {
    ctx.reply(msg.error);
    return;
  }

  return next();
}

module.exports = { authMiddleware, requireAuth };
