const { Bot, InlineKeyboard } = require('grammy');
const express = require('express');
const env = require('./config/env');
const logger = require('./utils/logger');
const { authMiddleware, requireAuth } = require('./middleware/auth');
const { rateLimitMiddleware } = require('./middleware/rateLimit');
const { getSession, setSession, clearSession, updateSessionData } = require('./middleware/session');
const { SESSION_STATES } = require('./config/constants');
const msg = require('./config/messages');
const { mainMenuKeyboard, backHomeKeyboard } = require('./keyboards/keyboards');

// Handlers
const startHandler = require('./handlers/start');
const menuHandler = require('./handlers/menu');
const buyHandler = require('./handlers/buy');
const sellHandler = require('./handlers/sell');
const bookingHandler = require('./handlers/booking');
const userHandler = require('./handlers/user');
const adminHandler = require('./handlers/admin');

// ── Initialize Bot ──
const bot = new Bot(env.BOT_TOKEN);

// ── Middleware ──
bot.use(rateLimitMiddleware);
bot.use(authMiddleware);

// ── /start Command ──
bot.command('start', async (ctx) => {
  // Store referral payload if present
  const payload = ctx.match;
  if (payload && payload.startsWith('ref_')) {
    setSession(ctx.from.id, null, { referredBy: null });
    // Try to resolve referrer
    const db = require('./db/queries');
    const refCode = payload.replace('ref_', '');
    const { data: referrer } = await db.query(db => db.from('users').select('id').eq('referral_code', refCode).single());
    if (referrer) {
      updateSessionData(ctx.from.id, { referredBy: referrer.id });
    }
  }
  await startHandler.handleStart(ctx);
});

// ── Contact Handler ──
bot.on('message:contact', async (ctx) => {
  await startHandler.handleContact(ctx);
});

// ── Callback Query Router ──
bot.callbackQuery(async (ctx) => {
  const data = ctx.callbackQuery.data;
  const userId = ctx.from.id;

  try {
    await ctx.answerCallbackQuery();

    // Channel subscription check
    if (data === 'check_subscription') {
      return startHandler.handleCheckSubscription(ctx);
    }

    // Main menu
    if (data === 'menu_main') {
      return menuHandler.showMainMenu(ctx);
    }

    // Buy flow
    if (data === 'menu_buy') {
      return buyHandler.startBuyFlow(ctx);
    }

    // Sell flow
    if (data === 'menu_sell') {
      return sellHandler.startSellFlow(ctx);
    }

    // Book offer
    if (data === 'menu_book') {
      return userHandler.browseOffers(ctx);
    }

    // My offers
    if (data === 'menu_my_offers') {
      return userHandler.showMyOffers(ctx);
    }

    // Referral
    if (data === 'menu_referral') {
      return userHandler.showReferral(ctx);
    }

    // Account
    if (data === 'menu_account') {
      return userHandler.showAccount(ctx);
    }

    // Support
    if (data === 'menu_support') {
      return userHandler.showSupport(ctx);
    }

    // Notifications
    if (data === 'menu_alerts') {
      return userHandler.showNotifications(ctx);
    }

    // Buy payment method toggles
    if (data.startsWith('pay_buy_')) {
      const method = data.replace('pay_buy_', '');
      if (method === 'done') return buyHandler.handleBuyPaymentDone(ctx);
      return buyHandler.handleBuyPaymentToggle(ctx, method);
    }

    // Sell payment method toggles
    if (data.startsWith('pay_sell_')) {
      const method = data.replace('pay_sell_', '');
      if (method === 'done') return sellHandler.handleSellPaymentDone(ctx);
      return sellHandler.handleSellPaymentToggle(ctx, method);
    }

    // Confirm/cancel buy
    if (data === 'confirm_buy') return buyHandler.confirmBuyOffer(ctx);
    if (data === 'cancel_buy') return buyHandler.cancelBuyOffer(ctx);

    // Confirm/cancel sell
    if (data === 'confirm_sell') return sellHandler.confirmSellOffer(ctx);
    if (data === 'cancel_sell') return sellHandler.cancelSellOffer(ctx);

    // Booking from channel
    if (data.startsWith('book_')) {
      const offerNumber = data.replace('book_', '');
      return bookingHandler.startBooking(ctx, offerNumber);
    }

    // Single payment method selection for booking
    if (data.startsWith('spay_')) {
      const method = data.replace('spay_', '');
      return bookingHandler.handleBookPayment(ctx, method);
    }

    // Confirm/cancel booking
    if (data === 'confirm_booking') return bookingHandler.confirmBooking(ctx);
    if (data === 'cancel_booking') return bookingHandler.cancelBooking(ctx);

    // Seller approve/reject
    if (data.startsWith('seller_approve_')) return bookingHandler.sellerApprove(ctx, data.replace('seller_approve_', ''));
    if (data.startsWith('seller_reject_')) return bookingHandler.sellerReject(ctx, data.replace('seller_reject_', ''));

    // Deposit confirmation
    if (data.startsWith('confirm_deposit_')) return bookingHandler.confirmDeposit(ctx, data.replace('confirm_deposit_', ''));

    // Receipt confirm/reject
    if (data.startsWith('confirm_receipt_')) return bookingHandler.confirmReceipt(ctx, data.replace('confirm_receipt_', ''));
    if (data.startsWith('reject_receipt_')) return bookingHandler.rejectReceipt(ctx, data.replace('reject_receipt_', ''));

    // Rating
    if (data.startsWith('rate_seller_')) {
      const parts = data.replace('rate_seller_', '').split('_');
      const orderId = parts[0];
      const rating = parseInt(parts[1]);
      const order = await require('./db/queries').getOrder(orderId);
      return bookingHandler.handleRating(ctx, orderId, order.data?.seller_id, rating);
    }
    if (data.startsWith('rate_buyer_')) {
      const parts = data.replace('rate_buyer_', '').split('_');
      const orderId = parts[0];
      const rating = parseInt(parts[1]);
      const order = await require('./db/queries').getOrder(orderId);
      return bookingHandler.handleRating(ctx, orderId, order.data?.buyer_id, rating);
    }

    // My offers pagination and details
    if (data.startsWith('my_offers_page_')) {
      const page = parseInt(data.replace('my_offers_page_', ''));
      return userHandler.showMyOffers(ctx, page);
    }
    if (data.startsWith('offer_detail_')) {
      return userHandler.showOfferDetail(ctx, data.replace('offer_detail_', ''));
    }
    if (data.startsWith('cancel_offer_')) {
      return userHandler.cancelOffer(ctx, data.replace('cancel_offer_', ''));
    }
    if (data.startsWith('repost_offer_')) {
      return userHandler.repostOffer(ctx, data.replace('repost_offer_', ''));
    }

    // Browse offers pagination
    if (data.startsWith('browse_page_')) {
      const page = parseInt(data.replace('browse_page_', ''));
      return userHandler.browseOffers(ctx, null, page);
    }

    // Notifications toggle
    if (data.startsWith('notif_')) {
      const field = data.replace('notif_', '');
      return userHandler.toggleNotification(ctx, field);
    }

    // Support
    if (data === 'support_new') return userHandler.startNewTicket(ctx);
    if (data === 'support_list') return userHandler.showTickets(ctx);

    // Admin panel
    if (data === 'admin_panel') return adminHandler.showAdminPanel(ctx);
    if (data === 'admin_stats') return adminHandler.showAdminStats(ctx);
    if (data === 'admin_users') return adminHandler.startUserSearch(ctx);
    if (data === 'admin_search') return adminHandler.startUserSearch(ctx);
    if (data === 'admin_settings') return adminHandler.showAdminSettings(ctx);
    if (data === 'admin_broadcast') return adminHandler.startBroadcast(ctx);
    if (data === 'admin_toggle_bot') return adminHandler.toggleBot(ctx);
    if (data === 'admin_add_admin') return adminHandler.startAddAdmin(ctx);
    if (data === 'admin_remove_admin') return adminHandler.startRemoveAdmin(ctx);
    if (data.startsWith('admin_user_')) return adminHandler.showAdminUser(ctx, parseInt(data.replace('admin_user_', '')));
    if (data.startsWith('admin_block_')) return adminHandler.blockUser(ctx, parseInt(data.replace('admin_block_', '')));
    if (data.startsWith('admin_unblock_')) return adminHandler.unblockUser(ctx, parseInt(data.replace('admin_unblock_', '')));
    if (data.startsWith('admin_suspend_')) return adminHandler.suspendUser(ctx, parseInt(data.replace('admin_suspend_', '')));
    if (data.startsWith('admin_edit_balance_')) return adminHandler.startEditBalance(ctx, parseInt(data.replace('admin_edit_balance_', '')));
    if (data.startsWith('admin_edit_rating_')) return adminHandler.startEditRating(ctx, parseInt(data.replace('admin_edit_rating_', '')));
    if (data.startsWith('admin_edit_trades_')) return adminHandler.startEditTrades(ctx, parseInt(data.replace('admin_edit_trades_', '')));
    if (data === 'admin_set_welcome') return adminHandler.startSetSetting(ctx, 'welcome_message', 'رسالة البداية');
    if (data === 'admin_set_subscription') return adminHandler.startSetSetting(ctx, 'subscription_message', 'رسالة الاشتراك');
    if (data === 'admin_set_fee') return adminHandler.startSetSetting(ctx, 'fee_percent', 'العمولة');
    if (data === 'admin_set_channel') return adminHandler.startSetSetting(ctx, 'channel_username', 'القناة');

    // Upload proof button
    if (data.startsWith('upload_proof_')) {
      const orderId = data.replace('upload_proof_', '');
      setSession(userId, 'upload_proof', { orderId });
      await ctx.reply('📸 يرجى إرسال صورة أو ملف كإثبات دفع:');
      return;
    }

  } catch (err) {
    logger.error('Callback query error', { error: err.message, data, userId });
  }
});

// ── Text Message Handler ──
bot.on('message:text', async (ctx) => {
  if (!ctx.from) return;
  const userId = ctx.from.id;
  const session = getSession(userId);
  const state = session?.state;

  try {
    // Admin states
    if (adminHandler.isAdmin(userId)) {
      if (state === SESSION_STATES.ADMIN_SEARCH) return adminHandler.handleUserSearch(ctx);
      if (state === SESSION_STATES.ADMIN_EDIT_BALANCE) return adminHandler.handleEditBalance(ctx);
      if (state === 'admin_edit_rating') return adminHandler.handleEditRating(ctx);
      if (state === 'admin_edit_trades') return adminHandler.handleEditTrades(ctx);
      if (state === SESSION_STATES.ADMIN_ADD_ADMIN) return adminHandler.handleAddAdmin(ctx);
      if (state === 'admin_remove_admin') return adminHandler.handleRemoveAdmin(ctx);
      if (state === SESSION_STATES.ADMIN_BROADCAST) return adminHandler.handleBroadcast(ctx);
      if (state === 'admin_set_setting') return adminHandler.handleSetSetting(ctx);
    }

    // Buy flow states
    if (state === SESSION_STATES.BUY_PRICE) return buyHandler.handleBuyPrice(ctx);
    if (state === SESSION_STATES.BUY_MIN) return buyHandler.handleBuyMin(ctx);
    if (state === SESSION_STATES.BUY_MAX) return buyHandler.handleBuyMax(ctx);

    // Sell flow states
    if (state === SESSION_STATES.SELL_PRICE) return sellHandler.handleSellPrice(ctx);
    if (state === SESSION_STATES.SELL_MIN) return sellHandler.handleSellMin(ctx);
    if (state === SESSION_STATES.SELL_MAX) return sellHandler.handleSellMax(ctx);

    // Booking flow
    if (state === SESSION_STATES.BOOK_AMOUNT) return bookingHandler.handleBookAmount(ctx);

    // Wallet input
    if (state === SESSION_STATES.ENTER_WALLET) return bookingHandler.handleWalletInput(ctx);
    if (state === SESSION_STATES.ENTER_BUYER_WALLET) return bookingHandler.handleBuyerWalletInput(ctx);

    // Support
    if (state === SESSION_STATES.SUPPORT_MESSAGE) return userHandler.handleSupportMessage(ctx);

    // No active session - show main menu
    if (!state) {
      return menuHandler.showMainMenu(ctx);
    }

  } catch (err) {
    logger.error('Message handler error', { error: err.message, userId, state });
    await ctx.reply(msg.error);
    clearSession(userId);
  }
});

// ── Photo/Document Handler (for payment proof) ──
bot.on('message:photo', async (ctx) => {
  const userId = ctx.from.id;
  const session = getSession(userId);

  if (session?.state === 'upload_proof' && session.data?.orderId) {
    return bookingHandler.handlePaymentProof(ctx, session.data.orderId);
  }

  // Support ticket with file
  if (session?.state === SESSION_STATES.SUPPORT_MESSAGE) {
    return userHandler.handleSupportMessage(ctx);
  }
});

bot.on('message:document', async (ctx) => {
  const userId = ctx.from.id;
  const session = getSession(userId);

  if (session?.state === 'upload_proof' && session.data?.orderId) {
    return bookingHandler.handlePaymentProof(ctx, session.data.orderId);
  }

  if (session?.state === SESSION_STATES.SUPPORT_MESSAGE) {
    return userHandler.handleSupportMessage(ctx);
  }
});

// ── Admin command ──
bot.command('admin', async (ctx) => {
  if (adminHandler.isAdmin(ctx.from.id)) {
    return adminHandler.showAdminPanel(ctx);
  }
});

// ── Error Handler ──
bot.catch((err) => {
  logger.error('Bot error', { error: err.message, stack: err.stack });
});

// ── Start Bot ──
async function startBot() {
  logger.info('Starting USDT P2P Bot...');

  if (env.WEBHOOK_URL) {
    // Webhook mode
    const app = express();

    app.use(express.json());
    app.post(`/bot${env.BOT_TOKEN}`, async (req, res) => {
      try {
        await bot.handleUpdate(req.body);
      } catch (err) {
        logger.error('Webhook handler error', { error: err.message });
      }
      res.sendStatus(200);
    });

    app.get('/health', (req, res) => {
      res.json({ status: 'ok', timestamp: new Date().toISOString() });
    });

    await bot.api.setWebhook(`${env.WEBHOOK_URL}/bot${env.BOT_TOKEN}`);
    app.listen(env.PORT, () => {
      logger.info(`Webhook server running on port ${env.PORT}`);
    });
  } else {
    // Polling mode
    await bot.start({
      onStart: (info) => {
        logger.info(`Bot started as @${info.username}`);
      },
    });
  }
}

// Handle process signals
process.on('SIGINT', () => {
  logger.info('Shutting down...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Shutting down...');
  process.exit(0);
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught exception', { error: err.message, stack: err.stack });
});

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled rejection', { reason });
});

startBot().catch((err) => {
  logger.error('Failed to start bot', { error: err.message });
  process.exit(1);
});
