const db = require('../db/queries');
const env = require('../config/env');
const msg = require('../config/messages');
const { fillTemplate, formatNumber } = require('../utils/helpers');
const { adminPanelKeyboard, adminUserKeyboard, mainMenuKeyboard, backHomeKeyboard } = require('../keyboards/keyboards');
const { setSession, getSession, clearSession, updateSessionData } = require('../middleware/session');
const { SESSION_STATES } = require('../config/constants');
const logger = require('../utils/logger');

function isAdmin(userId) {
  return env.ADMIN_IDS.includes(userId);
}

async function showAdminPanel(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  await ctx.reply(msg.admin.panel, { reply_markup: adminPanelKeyboard() });
}

async function showAdminStats(ctx) {
  if (!isAdmin(ctx.from.id)) return;

  const [userStats, offerStats, orderStats, referralStats] = await Promise.all([
    db.getUserStats(),
    db.getOfferStats(),
    db.getOrderStats(),
    db.getReferralStats(),
  ]);

  const text = fillTemplate(msg.admin.statsInfo, {
    users: userStats.total,
    newToday: userStats.today,
    offers: offerStats.total,
    activeOffers: offerStats.active,
    completed: orderStats.completed,
    pending: orderStats.pending,
    canceled: orderStats.canceled,
    volume: formatNumber(orderStats.volume),
    fees: formatNumber(orderStats.fees),
    referrals: referralStats.data?.length || 0,
  });

  await ctx.reply(text, { reply_markup: adminPanelKeyboard() });
}

async function startUserSearch(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  setSession(ctx.from.id, SESSION_STATES.ADMIN_SEARCH);
  await ctx.reply('🔍 أدخل معرف المستخدم أو اسم المستخدم أو رقم الهاتف:', { reply_markup: backHomeKeyboard('admin_panel') });
}

async function handleUserSearch(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  const searchTerm = ctx.message.text.trim();
  clearSession(ctx.from.id);

  const results = await db.searchUsers(searchTerm);

  if (results.error || !results.data || results.data.length === 0) {
    await ctx.reply('⚠️ لم يتم العثور على مستخدم.', { reply_markup: adminPanelKeyboard() });
    return;
  }

  const kb = new (require('grammy')).InlineKeyboard();
  for (const user of results.data) {
    kb.text(`👤 ${user.username || user.id} | ${user.phone || ''}`, `admin_user_${user.id}`).row();
  }
  kb.text('🏠 الرئيسية', 'menu_main');

  await ctx.reply('🔍 نتائج البحث:', { reply_markup: kb });
}

async function showAdminUser(ctx, userId) {
  if (!isAdmin(ctx.from.id)) return;

  const user = await db.getUser(userId);
  if (user.error || !user.data) {
    await ctx.reply('⚠️ المستخدم غير موجود.');
    return;
  }

  const statusMap = { active: 'طبيعي ✅', blocked: 'محظور 🚫', suspended: 'موقوف ⏸' };
  const text = `👤 ملف المستخدم\n\n🆔 ID: ${user.data.id}\n📛 الاسم: ${[user.data.first_name, user.data.last_name].filter(Boolean).join(' ')}\n👤 اسم المستخدم: @${user.data.username || 'غير محدد'}\n📱 الهاتف: ${user.data.phone || 'غير محدد'}\n⭐ التقييم: ${user.data.rating}\n🔄 العمليات: ${user.data.total_trades}\n💰 الرصيد: ${formatNumber(user.data.balance)} USDT\n📌 الحالة: ${statusMap[user.data.status]}\n📅 التسجيل: ${new Date(user.data.created_at).toLocaleDateString('ar-SA')}`;

  await ctx.reply(text, { reply_markup: adminUserKeyboard(userId) });
}

async function blockUser(ctx, userId) {
  if (!isAdmin(ctx.from.id)) return;
  await db.updateUser(userId, { status: 'blocked' });
  await db.createAuditLog(ctx.from.id, 'block_user', 'user', String(userId));
  await ctx.reply('✅ تم حظر المستخدم.', { reply_markup: adminPanelKeyboard() });
}

async function unblockUser(ctx, userId) {
  if (!isAdmin(ctx.from.id)) return;
  await db.updateUser(userId, { status: 'active' });
  await db.createAuditLog(ctx.from.id, 'unblock_user', 'user', String(userId));
  await ctx.reply('✅ تم إلغاء حظر المستخدم.', { reply_markup: adminPanelKeyboard() });
}

async function suspendUser(ctx, userId) {
  if (!isAdmin(ctx.from.id)) return;
  await db.updateUser(userId, { status: 'suspended' });
  await db.createAuditLog(ctx.from.id, 'suspend_user', 'user', String(userId));
  await ctx.reply('✅ تم إيقاف المستخدم مؤقتًا.', { reply_markup: adminPanelKeyboard() });
}

async function startEditBalance(ctx, userId) {
  if (!isAdmin(ctx.from.id)) return;
  setSession(ctx.from.id, SESSION_STATES.ADMIN_EDIT_BALANCE, { targetUserId: userId });
  await ctx.reply('💰 أدخل الرصيد الجديد:', { reply_markup: backHomeKeyboard('admin_panel') });
}

async function handleEditBalance(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  const session = getSession(ctx.from.id);
  const amount = parseFloat(ctx.message.text);

  if (isNaN(amount) || amount < 0) {
    await ctx.reply(msg.invalidInput);
    return;
  }

  await db.updateUser(session.data.targetUserId, { balance: amount });
  await db.createAuditLog(ctx.from.id, 'edit_balance', 'user', String(session.data.targetUserId), { newBalance: amount });
  clearSession(ctx.from.id);
  await ctx.reply('✅ تم تعديل الرصيد.', { reply_markup: adminPanelKeyboard() });
}

async function startEditRating(ctx, userId) {
  if (!isAdmin(ctx.from.id)) return;
  setSession(ctx.from.id, 'admin_edit_rating', { targetUserId: userId });
  await ctx.reply('⭐ أدخل التقييم الجديد (1-5):', { reply_markup: backHomeKeyboard('admin_panel') });
}

async function handleEditRating(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  const session = getSession(ctx.from.id);
  const rating = parseInt(ctx.message.text);

  if (isNaN(rating) || rating < 1 || rating > 5) {
    await ctx.reply('⚠️ التقييم يجب أن يكون بين 1 و 5.');
    return;
  }

  await db.updateUser(session.data.targetUserId, { rating });
  await db.createAuditLog(ctx.from.id, 'edit_rating', 'user', String(session.data.targetUserId), { newRating: rating });
  clearSession(ctx.from.id);
  await ctx.reply('✅ تم تعديل التقييم.', { reply_markup: adminPanelKeyboard() });
}

async function startEditTrades(ctx, userId) {
  if (!isAdmin(ctx.from.id)) return;
  setSession(ctx.from.id, 'admin_edit_trades', { targetUserId: userId });
  await ctx.reply('🔄 أدخل عدد العمليات الجديد:', { reply_markup: backHomeKeyboard('admin_panel') });
}

async function handleEditTrades(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  const session = getSession(ctx.from.id);
  const trades = parseInt(ctx.message.text);

  if (isNaN(trades) || trades < 0) {
    await ctx.reply(msg.invalidInput);
    return;
  }

  await db.updateUser(session.data.targetUserId, { total_trades: trades });
  await db.createAuditLog(ctx.from.id, 'edit_trades', 'user', String(session.data.targetUserId), { newTrades: trades });
  clearSession(ctx.from.id);
  await ctx.reply('✅ تم تعديل عدد العمليات.', { reply_markup: adminPanelKeyboard() });
}

async function startAddAdmin(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  setSession(ctx.from.id, SESSION_STATES.ADMIN_ADD_ADMIN);
  await ctx.reply('➕ أدخل معرف المستخدم (Telegram ID) لإضافته كأدمن:', { reply_markup: backHomeKeyboard('admin_panel') });
}

async function handleAddAdmin(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  const userId = parseInt(ctx.message.text);
  clearSession(ctx.from.id);

  if (isNaN(userId)) {
    await ctx.reply(msg.invalidInput);
    return;
  }

  await db.updateUser(userId, { is_admin: true });
  await db.createAuditLog(ctx.from.id, 'add_admin', 'user', String(userId));
  await ctx.reply('✅ تم إضافة الأدمن.', { reply_markup: adminPanelKeyboard() });
}

async function startRemoveAdmin(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  setSession(ctx.from.id, 'admin_remove_admin');
  await ctx.reply('➖ أدخل معرف المستخدم (Telegram ID) لإزالته من الأدمن:', { reply_markup: backHomeKeyboard('admin_panel') });
}

async function handleRemoveAdmin(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  const userId = parseInt(ctx.message.text);
  clearSession(ctx.from.id);

  if (isNaN(userId)) {
    await ctx.reply(msg.invalidInput);
    return;
  }

  await db.updateUser(userId, { is_admin: false });
  await db.createAuditLog(ctx.from.id, 'remove_admin', 'user', String(userId));
  await ctx.reply('✅ تم إزالة الأدمن.', { reply_markup: adminPanelKeyboard() });
}

async function toggleBot(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  const current = await db.getBotSetting('bot_enabled');
  const newValue = current.data?.value === 'true' ? 'false' : 'true';
  await db.setBotSetting('bot_enabled', newValue);
  await db.createAuditLog(ctx.from.id, 'toggle_bot', 'system', 'bot_enabled', { newValue });
  const status = newValue === 'true' ? 'مفعّل ✅' : 'معطّل ❌';
  await ctx.reply(`🔌 حالة البوت: ${status}`, { reply_markup: adminPanelKeyboard() });
}

async function startBroadcast(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  setSession(ctx.from.id, SESSION_STATES.ADMIN_BROADCAST);
  await ctx.reply('📢 أدخل الرسالة المراد إرسالها لجميع المستخدمين:', { reply_markup: backHomeKeyboard('admin_panel') });
}

async function handleBroadcast(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  const message = ctx.message.text;
  clearSession(ctx.from.id);

  const { data: users } = await db.query(db => db.from('users').select('id').eq('status', 'active'));
  if (!users) {
    await ctx.reply(msg.error);
    return;
  }

  let sent = 0;
  let failed = 0;

  for (const user of users) {
    try {
      await ctx.api.sendMessage(user.id, `📢 رسالة من الإدارة\n\n${message}`);
      sent++;
    } catch {
      failed++;
    }
  }

  await db.createAuditLog(ctx.from.id, 'broadcast', 'system', 'all', { sent, failed });
  await ctx.reply(`✅ تم إرسال الرسالة\n\n📤 مرسلة: ${sent}\n❌ فاشلة: ${failed}`, { reply_markup: adminPanelKeyboard() });
}

async function showAdminSettings(ctx) {
  if (!isAdmin(ctx.from.id)) return;

  const settings = await db.query(db => db.from('bot_settings').select('*'));
  let text = '⚙️ إعدادات البوت\n\n';

  for (const s of (settings.data || [])) {
    text += `📌 ${s.key}: ${s.value}\n`;
  }

  const kb = new (require('grammy')).InlineKeyboard()
    .text('📝 تعديل رسالة البداية', 'admin_set_welcome')
    .row()
    .text('📝 تعديل رسالة الاشتراك', 'admin_set_subscription')
    .row()
    .text('💰 تعديل العمولة', 'admin_set_fee')
    .row()
    .text('📢 تعديل القناة', 'admin_set_channel')
    .row()
    .text('🏠 الرئيسية', 'menu_main');

  await ctx.reply(text, { reply_markup: kb });
}

async function startSetSetting(ctx, key, label) {
  if (!isAdmin(ctx.from.id)) return;
  setSession(ctx.from.id, 'admin_set_setting', { key, label });
  await ctx.reply(`📝 أدخل القيمة الجديدة لـ ${label}:`, { reply_markup: backHomeKeyboard('admin_panel') });
}

async function handleSetSetting(ctx) {
  if (!isAdmin(ctx.from.id)) return;
  const session = getSession(ctx.from.id);
  const value = ctx.message.text.trim();

  await db.setBotSetting(session.data.key, value);
  await db.createAuditLog(ctx.from.id, 'set_setting', 'setting', session.data.key, { newValue: value });
  clearSession(ctx.from.id);
  await ctx.reply(`✅ تم تعديل ${session.data.label}.`, { reply_markup: adminPanelKeyboard() });
}

module.exports = {
  isAdmin,
  showAdminPanel,
  showAdminStats,
  startUserSearch,
  handleUserSearch,
  showAdminUser,
  blockUser,
  unblockUser,
  suspendUser,
  startEditBalance,
  handleEditBalance,
  startEditRating,
  handleEditRating,
  startEditTrades,
  handleEditTrades,
  startAddAdmin,
  handleAddAdmin,
  startRemoveAdmin,
  handleRemoveAdmin,
  toggleBot,
  startBroadcast,
  handleBroadcast,
  showAdminSettings,
  startSetSetting,
  handleSetSetting,
};
