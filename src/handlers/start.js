const db = require('../db/queries');
const env = require('../config/env');
const msg = require('../config/messages');
const { generateReferralCode } = require('../utils/helpers');
const { contactKeyboard, channelKeyboard, mainMenuKeyboard } = require('../keyboards/keyboards');
const logger = require('../utils/logger');

async function handleStart(ctx) {
  const userId = ctx.from.id;
  const startPayload = ctx.match;

  // Check for referral
  let referredBy = null;
  if (startPayload && startPayload.startsWith('ref_')) {
    const refCode = startPayload.replace('ref_', '');
    // Try to find referrer by referral code
    const { data: referrer } = await db.query(db => db.from('users').select('id').eq('referral_code', refCode).single());
    if (referrer) referredBy = referrer.id;
  }

  const user = await db.getUser(userId);

  // New user or no phone - ask for contact
  if (user.error || !user.data || !user.data.phone) {
    const welcomeMsg = msg.welcome.replace('{appName}', env.APP_NAME);
    await ctx.reply(welcomeMsg, { reply_markup: contactKeyboard() });
    return;
  }

  // Has phone but need to check channel subscription
  await checkAndShowMenu(ctx, user.data);
}

async function handleContact(ctx) {
  const contact = ctx.message.contact;
  if (!contact || !contact.phone_number) {
    await ctx.reply(msg.invalidInput);
    return;
  }

  const userId = ctx.from.id;
  const phone = contact.phone_number;

  // Check referral code in session
  const { getSession } = require('../middleware/session');
  const session = getSession(userId);
  const referredBy = session.data?.referredBy || null;

  // Create or update user
  const userData = {
    id: userId,
    username: ctx.from.username || null,
    first_name: ctx.from.first_name || null,
    last_name: ctx.from.last_name || null,
    phone,
    referral_code: generateReferralCode(userId),
    referred_by: referredBy,
  };

  const user = await db.upsertUser(userData);
  if (user.error) {
    await ctx.reply(msg.error);
    return;
  }

  // Handle referral
  if (referredBy) {
    await db.createReferral(referredBy, userId);
  }

  // Now check channel subscription
  await showChannelSubscription(ctx);
}

async function showChannelSubscription(ctx) {
  await ctx.reply(msg.channelSub, {
    reply_markup: channelKeyboard(env.CHANNEL_URL),
    link_preview_options: { is_disabled: true },
  });
}

async function checkAndShowMenu(ctx, user) {
  // Check channel subscription
  const isMember = await checkChannelMembership(ctx, user.id);

  if (!isMember) {
    await showChannelSubscription(ctx);
    return;
  }

  // Show main menu
  await ctx.reply(msg.mainMenu, { reply_markup: mainMenuKeyboard() });
}

async function checkChannelMembership(ctx, userId) {
  try {
    const chatMember = await ctx.api.getChatMember(env.CHANNEL_USERNAME, userId);
    const isMember = ['member', 'administrator', 'creator'].includes(chatMember.status);
    await db.logChannelCheck(userId, isMember);
    return isMember;
  } catch (error) {
    logger.error('Channel membership check failed', { error: error.message, userId });
    // If we can't check, allow through
    return true;
  }
}

async function handleCheckSubscription(ctx) {
  const userId = ctx.from.id;
  const isMember = await checkChannelMembership(ctx, userId);

  if (isMember) {
    const user = await db.getUser(userId);
    await ctx.reply(msg.mainMenu, { reply_markup: mainMenuKeyboard() });
  } else {
    await ctx.reply(msg.notSubscribed, {
      reply_markup: channelKeyboard(env.CHANNEL_URL),
    });
  }
}

module.exports = {
  handleStart,
  handleContact,
  handleCheckSubscription,
  checkChannelMembership,
  checkAndShowMenu,
};
