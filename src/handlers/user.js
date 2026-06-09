const db = require('../db/queries');
const env = require('../config/env');
const msg = require('../config/messages');
const { PAYMENT_METHODS, OFFER_STATUS, PAGINATION_SIZE } = require('../config/constants');
const { fillTemplate, formatNumber } = require('../utils/helpers');
const {
  mainMenuKeyboard,
  offerActionsKeyboard,
  backHomeKeyboard,
  paginationKeyboard,
  notificationKeyboard,
  supportKeyboard,
  singlePaymentMethodsKeyboard,
  channelOfferKeyboard,
} = require('../keyboards/keyboards');
const { publishOfferToChannel } = require('./buy');
const logger = require('../utils/logger');

// ── My Offers ──

async function showMyOffers(ctx, page = 1) {
  const userId = ctx.from.id;
  const result = await db.getUserOffers(userId, page, PAGINATION_SIZE);

  if (result.error || !result.data || result.data.length === 0) {
    await ctx.reply(msg.myOffers.noOffers, { reply_markup: mainMenuKeyboard() });
    return;
  }

  const total = parseInt(result.count) || 0;
  const totalPages = Math.ceil(total / PAGINATION_SIZE);

  let text = '📋 عروضي\n\n';
  for (const offer of result.data) {
    const typeLabel = offer.type === 'buy' ? 'شراء' : 'بيع';
    const statusEmoji = { active: '🟢', booked: '🟡', completed: '✅', canceled: '❌', archived: '📦' };
    text += `${statusEmoji[offer.status] || '⚪'} #${offer.offer_number} | ${typeLabel} | ${formatNumber(offer.min_amount)}→${formatNumber(offer.max_amount)} USDT | ${formatNumber(offer.price)} | ${offer.status}\n\n`;
  }

  const kb = paginationKeyboard(page, totalPages, 'my_offers_page_', 'my_offers_page_');
  // Add detail buttons for each offer
  for (const offer of result.data) {
    kb.text(`#${offer.offer_number} التفاصيل`, `offer_detail_${offer.id}`);
  }
  kb.row().text('🏠 الرئيسية', 'menu_main');

  await ctx.reply(text, { reply_markup: kb });
}

async function showOfferDetail(ctx, offerId) {
  const offer = await db.getOffer(offerId);
  if (offer.error || !offer.data) {
    await ctx.reply(msg.error);
    return;
  }

  const typeLabel = offer.data.type === 'buy' ? 'شراء' : 'بيع';
  const pmLabels = offer.data.payment_methods.map(m => PAYMENT_METHODS[m] || m).join('، ');
  const statusEmoji = { active: '🟢', booked: '🟡', completed: '✅', canceled: '❌', archived: '📦' };

  const text = `📋 عرض #${offer.data.offer_number}\n\n📊 النوع: ${typeLabel}\n💵 الكمية: ${formatNumber(offer.data.min_amount)} → ${formatNumber(offer.data.max_amount)} USDT\n💲 السعر: ${formatNumber(offer.data.price)}\n💳 طرق الدفع: ${pmLabels}\n📌 الحالة: ${statusEmoji[offer.data.status] || ''} ${offer.data.status}`;

  await ctx.reply(text, { reply_markup: offerActionsKeyboard(offerId) });
}

async function cancelOffer(ctx, offerId) {
  const { OFFER_STATUS } = require('../config/constants');
  await db.updateOffer(offerId, { status: OFFER_STATUS.CANCELED });
  await ctx.reply('✅ تم إلغاء العرض.', { reply_markup: mainMenuKeyboard() });
}

async function repostOffer(ctx, offerId) {
  const offer = await db.getOffer(offerId);
  if (offer.error || !offer.data) {
    await ctx.reply(msg.error);
    return;
  }

  if (offer.data.status !== OFFER_STATUS.CANCELED && offer.data.status !== OFFER_STATUS.ARCHIVED) {
    await ctx.reply('⚠️ لا يمكن إعادة نشر هذا العرض.');
    return;
  }

  await db.updateOffer(offerId, { status: OFFER_STATUS.ACTIVE });
  await publishOfferToChannel(ctx, { ...offer.data, id: offerId, user_id: offer.data.user_id, offer_number: offer.data.offer_number });
  await ctx.reply('✅ تم إعادة نشر العرض.', { reply_markup: mainMenuKeyboard() });
}

// ── Browse/Book Offers ──

async function browseOffers(ctx, type = null, page = 1) {
  const result = await db.getActiveOffers(type, page, PAGINATION_SIZE);

  if (result.error || !result.data || result.data.length === 0) {
    await ctx.reply('لا توجد عروض متاحة حاليًا.', { reply_markup: mainMenuKeyboard() });
    return;
  }

  const total = parseInt(result.count) || 0;
  const totalPages = Math.ceil(total / PAGINATION_SIZE);

  let text = '📌 العروض المتاحة\n\n';
  for (const offer of result.data) {
    const typeLabel = offer.type === 'buy' ? 'شراء' : 'بيع';
    const rating = offer.users?.rating || 0;
    const trades = offer.users?.total_trades || 0;
    text += `#${offer.offer_number} | ${typeLabel} | ${formatNumber(offer.min_amount)}→${formatNumber(offer.max_amount)} USDT | ${formatNumber(offer.price)}\n👤 @${offer.users?.username || 'مستخدم'} | ⭐${rating} | 🔄${trades}\n\n`;
  }

  const kb = new (require('grammy')).InlineKeyboard();
  for (const offer of result.data) {
    kb.text(`🛒 حجز #${offer.offer_number}`, `book_${offer.offer_number}`).row();
  }
  if (page > 1) kb.text('⏮ السابق', `browse_page_${page - 1}`);
  if (page < totalPages) kb.text('التالي ⏭', `browse_page_${page + 1}`);
  kb.row().text('🏠 الرئيسية', 'menu_main');

  await ctx.reply(text, { reply_markup: kb });
}

// ── Referral ──

async function showReferral(ctx) {
  const userId = ctx.from.id;
  const user = await db.ensureReferralCode(userId);
  const referrals = await db.getUserReferrals(userId);

  const refCode = user.data?.referral_code || '';
  const refLink = `https://t.me/${env.BOT_USERNAME}?start=ref_${refCode}`;
  const refCount = referrals.data?.length || 0;
  const refTrades = 0;
  const refEarnings = 0;

  const text = fillTemplate(msg.referral.info, {
    refLink,
    count: refCount,
    earnings: formatNumber(refEarnings),
    trades: refTrades,
  });

  await ctx.reply(text, { reply_markup: mainMenuKeyboard() });
}

// ── Account ──

async function showAccount(ctx) {
  const userId = ctx.from.id;
  const user = await db.getUser(userId);

  if (user.error || !user.data) {
    await ctx.reply(msg.error);
    return;
  }

  const statusMap = { active: 'طبيعي ✅', blocked: 'محظور 🚫', suspended: 'موقوف ⏸' };
  const referrals = await db.getUserReferrals(userId);

  const text = fillTemplate(msg.account.info, {
    name: [user.data.first_name, user.data.last_name].filter(Boolean).join(' ') || 'غير محدد',
    phone: user.data.phone || 'غير محدد',
    id: user.data.id,
    date: new Date(user.data.created_at).toLocaleDateString('ar-SA'),
    trades: user.data.total_trades,
    rating: user.data.rating,
    balance: formatNumber(user.data.balance),
    referrals: referrals.data?.length || 0,
    status: statusMap[user.data.status] || user.data.status,
  });

  await ctx.reply(text, { reply_markup: mainMenuKeyboard() });
}

// ── Support ──

async function showSupport(ctx) {
  await ctx.reply(msg.support.menu, { reply_markup: supportKeyboard() });
}

async function startNewTicket(ctx) {
  const { setSession } = require('../middleware/session');
  const { SESSION_STATES } = require('../config/constants');
  setSession(ctx.from.id, SESSION_STATES.SUPPORT_MESSAGE);
  await ctx.reply(msg.support.enterMessage, { reply_markup: backHomeKeyboard() });
}

async function handleSupportMessage(ctx) {
  const userId = ctx.from.id;
  const { clearSession } = require('../middleware/session');

  const message = ctx.message.text || '';
  const fileId = ctx.message.photo?.[ctx.message.photo.length - 1]?.file_id || ctx.message.document?.file_id || null;

  const ticket = await db.createTicket(userId, message.slice(0, 100));
  if (ticket.error) {
    await ctx.reply(msg.error);
    clearSession(userId);
    return;
  }

  await db.addTicketMessage(ticket.data.id, userId, message, fileId);

  const text = fillTemplate(msg.support.ticketCreated, { ticketId: ticket.data.ticket_number });
  await ctx.reply(text, { reply_markup: mainMenuKeyboard() });
  clearSession(userId);

  // Notify admins
  const admins = env.ADMIN_IDS;
  for (const adminId of admins) {
    try {
      await ctx.api.sendMessage(adminId, `📩 تذكرة جديدة #${ticket.data.ticket_number}\n\n👤 من: ${ctx.from.username ? '@' + ctx.from.username : userId}\n📝 ${message.slice(0, 200)}`);
    } catch (e) { /* ignore if admin blocked bot */ }
  }
}

async function showTickets(ctx, page = 1) {
  const userId = ctx.from.id;
  const result = await db.getUserTickets(userId, page, 5);

  if (result.error || !result.data || result.data.length === 0) {
    await ctx.reply('لا توجد تذاكر سابقة.', { reply_markup: mainMenuKeyboard() });
    return;
  }

  let text = '📋 التذاكر السابقة\n\n';
  const kb = new (require('grammy')).InlineKeyboard();
  for (const ticket of result.data) {
    const statusEmoji = { open: '🟢', in_progress: '🟡', resolved: '✅', closed: '🔒' };
    text += `${statusEmoji[ticket.status] || '⚪'} #${ticket.ticket_number} | ${ticket.status} | ${new Date(ticket.created_at).toLocaleDateString('ar-SA')}\n`;
    kb.text(`#${ticket.ticket_number}`, `ticket_${ticket.id}`).row();
  }
  kb.text('🏠 الرئيسية', 'menu_main');

  await ctx.reply(text, { reply_markup: kb });
}

// ── Notifications ──

async function showNotifications(ctx) {
  const userId = ctx.from.id;
  const settings = await db.getNotificationSettings(userId);

  if (settings.error) {
    await ctx.reply(msg.error);
    return;
  }

  await ctx.reply(msg.alerts.menu, { reply_markup: notificationKeyboard(settings.data) });
}

async function toggleNotification(ctx, field) {
  const userId = ctx.from.id;
  const settings = await db.getNotificationSettings(userId);

  if (settings.error) {
    await ctx.reply(msg.error);
    return;
  }

  const newValue = !settings.data[field];
  await db.updateNotificationSettings(userId, { [field]: newValue });

  const updated = await db.getNotificationSettings(userId);
  await ctx.reply(msg.alerts.menu, { reply_markup: notificationKeyboard(updated.data) });
}

module.exports = {
  showMyOffers,
  showOfferDetail,
  cancelOffer,
  repostOffer,
  browseOffers,
  showReferral,
  showAccount,
  showSupport,
  startNewTicket,
  handleSupportMessage,
  showTickets,
  showNotifications,
  toggleNotification,
};
