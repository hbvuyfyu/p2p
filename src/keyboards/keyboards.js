const { InlineKeyboard, Keyboard } = require('grammy');
const msg = require('../config/messages');
const { PAYMENT_METHODS } = require('../config/constants');

function contactKeyboard() {
  return new Keyboard().requestContact(msg.shareContact).resized().oneTime();
}

function channelKeyboard(channelUrl) {
  return new InlineKeyboard()
    .url(msg.goToChannel, channelUrl)
    .row()
    .text(msg.checkSubscription, 'check_subscription');
}

function mainMenuKeyboard() {
  return new InlineKeyboard()
    .text(msg.buyBtn, 'menu_buy').text(msg.sellBtn, 'menu_sell')
    .row()
    .text(msg.bookOfferBtn, 'menu_book').text(msg.myOffersBtn, 'menu_my_offers')
    .row()
    .text(msg.referralBtn, 'menu_referral').text(msg.accountBtn, 'menu_account')
    .row()
    .text(msg.supportBtn, 'menu_support').text(msg.alertsBtn, 'menu_alerts');
}

function backKeyboard(callback = 'menu_main') {
  return new InlineKeyboard().text(msg.backBtn, callback);
}

function homeKeyboard() {
  return new InlineKeyboard().text(msg.homeBtn, 'menu_main');
}

function backHomeKeyboard(backCallback = null) {
  const kb = new InlineKeyboard();
  if (backCallback) kb.text(msg.backBtn, backCallback);
  kb.row().text(msg.homeBtn, 'menu_main');
  return kb;
}

function confirmCancelKeyboard(confirmCb, cancelCb) {
  return new InlineKeyboard()
    .text(msg.confirmBtn, confirmCb)
    .text(msg.cancelBtn, cancelCb);
}

function paymentMethodsKeyboard(selected = [], prefix = 'pay_') {
  const kb = new InlineKeyboard();
  const entries = Object.entries(PAYMENT_METHODS);
  for (const [key, label] of entries) {
    const isSelected = selected.includes(key);
    const text = isSelected ? `✅ ${label}` : label;
    kb.text(text, `${prefix}${key}`).row();
  }
  kb.text(msg.doneBtn, `${prefix}done`);
  return kb;
}

function singlePaymentMethodsKeyboard(methods, prefix = 'spay_') {
  const kb = new InlineKeyboard();
  for (const method of methods) {
    const label = PAYMENT_METHODS[method] || method;
    kb.text(label, `${prefix}${method}`).row();
  }
  return kb;
}

function paginationKeyboard(page, totalPages, prevCb, nextCb, detailPrefix = null) {
  const kb = new InlineKeyboard();
  if (page > 1) kb.text(msg.prevBtn, `${prevCb}${page - 1}`);
  if (page < totalPages) kb.text(msg.nextBtn, `${nextCb}${page + 1}`);
  kb.row();
  kb.text(msg.homeBtn, 'menu_main');
  return kb;
}

function ratingKeyboard(orderId, prefix = 'rate_') {
  const kb = new InlineKeyboard();
  for (let i = 1; i <= 5; i++) {
    kb.text(`${'⭐'.repeat(i)}`, `${prefix}${orderId}_${i}`);
    if (i < 5 && i % 5 !== 0) kb.row();
  }
  return kb;
}

function notificationKeyboard(settings) {
  const kb = new InlineKeyboard();
  kb.text(settings.trades ? `${msg.alerts.trades} ${msg.alerts.enabled}` : `${msg.alerts.trades} ${msg.alerts.disabled}`, 'notif_trades').row();
  kb.text(settings.messages ? `${msg.alerts.messages} ${msg.alerts.enabled}` : `${msg.alerts.messages} ${msg.alerts.disabled}`, 'notif_messages').row();
  kb.text(settings.offers ? `${msg.alerts.offers} ${msg.alerts.enabled}` : `${msg.alerts.offers} ${msg.alerts.disabled}`, 'notif_offers').row();
  kb.text(settings.referrals ? `${msg.alerts.referrals} ${msg.alerts.enabled}` : `${msg.alerts.referrals} ${msg.alerts.disabled}`, 'notif_referrals').row();
  kb.text(msg.homeBtn, 'menu_main');
  return kb;
}

function channelOfferKeyboard(offerNumber) {
  return new InlineKeyboard().text(msg.bookNowBtn, `book_${offerNumber}`);
}

function adminPanelKeyboard() {
  return new InlineKeyboard()
    .text(msg.admin.stats, 'admin_stats').text(msg.admin.users, 'admin_users')
    .row()
    .text(msg.admin.offers, 'admin_offers').text(msg.admin.orders, 'admin_orders')
    .row()
    .text(msg.admin.settings, 'admin_settings').text(msg.admin.broadcast, 'admin_broadcast')
    .row()
    .text(msg.admin.searchUser, 'admin_search').text(msg.admin.toggleBot, 'admin_toggle_bot')
    .row()
    .text(msg.admin.addUser, 'admin_add_admin').text(msg.admin.removeAdmin, 'admin_remove_admin')
    .row()
    .text(msg.homeBtn, 'menu_main');
}

function adminUserKeyboard(userId) {
  return new InlineKeyboard()
    .text('🔒 حظر', `admin_block_${userId}`)
    .text('🔓 إلغاء الحظر', `admin_unblock_${userId}`)
    .row()
    .text('⏸ إيقاف', `admin_suspend_${userId}`)
    .text('💰 تعديل الرصيد', `admin_edit_balance_${userId}`)
    .row()
    .text('⭐ تعديل التقييم', `admin_edit_rating_${userId}`)
    .text('🔄 تعديل العمليات', `admin_edit_trades_${userId}`)
    .row()
    .text('🏠 الرئيسية', 'menu_main');
}

function offerActionsKeyboard(offerId) {
  return new InlineKeyboard()
    .text(msg.myOffers.editBtn, `edit_offer_${offerId}`)
    .text(msg.myOffers.cancelOfferBtn, `cancel_offer_${offerId}`)
    .row()
    .text(msg.myOffers.repostBtn, `repost_offer_${offerId}`)
    .text(msg.homeBtn, 'menu_main');
}

function supportKeyboard() {
  return new InlineKeyboard()
    .text(msg.support.newTicket, 'support_new')
    .text(msg.support.myTickets, 'support_list')
    .row()
    .text(msg.homeBtn, 'menu_main');
}

function sellerApprovalKeyboard(orderId) {
  return new InlineKeyboard()
    .text(msg.confirmBtn, `seller_approve_${orderId}`)
    .text(msg.cancelBtn, `seller_reject_${orderId}`);
}

function sellerConfirmReceiptKeyboard(orderId) {
  return new InlineKeyboard()
    .text(msg.escrow.confirmReceipt, `confirm_receipt_${orderId}`)
    .text(msg.escrow.rejectReceipt, `reject_receipt_${orderId}`);
}

module.exports = {
  contactKeyboard,
  channelKeyboard,
  mainMenuKeyboard,
  backKeyboard,
  homeKeyboard,
  backHomeKeyboard,
  confirmCancelKeyboard,
  paymentMethodsKeyboard,
  singlePaymentMethodsKeyboard,
  paginationKeyboard,
  ratingKeyboard,
  notificationKeyboard,
  channelOfferKeyboard,
  adminPanelKeyboard,
  adminUserKeyboard,
  offerActionsKeyboard,
  supportKeyboard,
  sellerApprovalKeyboard,
  sellerConfirmReceiptKeyboard,
};
