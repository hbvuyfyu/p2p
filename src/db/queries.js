const { query } = require('./supabase');
const { generateReferralCode } = require('../utils/helpers');
const logger = require('../utils/logger');

// ── Users ──

async function upsertUser(userData) {
  return query(db => db.from('users').upsert(userData, { onConflict: 'id' }).select().single());
}

async function getUser(id) {
  return query(db => db.from('users').select('*').eq('id', id).single());
}

async function updateUser(id, data) {
  return query(db => db.from('users').update({ ...data, updated_at: new Date().toISOString() }).eq('id', id).select().single());
}

async function searchUsers(searchTerm) {
  const num = parseInt(searchTerm);
  if (!isNaN(num)) {
    return query(db => db.from('users').select('*').or(`id.eq.${num},phone.ilike.%${searchTerm}%,username.ilike.%${searchTerm}%`).limit(10));
  }
  return query(db => db.from('users').select('*').or(`username.ilike.%${searchTerm}%,phone.ilike.%${searchTerm}%`).limit(10));
}

async function getUserStats() {
  const [total, today] = await Promise.all([
    query(db => db.from('users').select('id', { count: 'exact', head: true })),
    query(db => db.from('users').select('id').gte('created_at', new Date(new Date().setHours(0, 0, 0, 0)).toISOString())),
  ]);
  return {
    total: total.data?.length ?? 0,
    today: today.data?.length ?? 0,
  };
}

// ── Offers ──

async function createOffer(offerData) {
  return query(db => db.from('offers').insert(offerData).select().single());
}

async function getOffer(id) {
  return query(db => db.from('offers').select('*, users!offers_user_id_fkey(username, rating, total_trades)').eq('id', id).single());
}

async function getOfferByNumber(number) {
  return query(db => db.from('offers').select('*, users!offers_user_id_fkey(username, rating, total_trades)').eq('offer_number', number).single());
}

async function getUserOffers(userId, page = 1, limit = 5) {
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  return query(db => db.from('offers').select('*', { count: 'exact' }).eq('user_id', userId).order('created_at', { ascending: false }).range(from, to));
}

async function getActiveOffers(type, page = 1, limit = 5) {
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  let q = db => db.from('offers').select('*, users!offers_user_id_fkey(username, rating, total_trades)', { count: 'exact' }).eq('status', 'active').order('created_at', { ascending: false }).range(from, to);
  if (type) {
    q = db => db.from('offers').select('*, users!offers_user_id_fkey(username, rating, total_trades)', { count: 'exact' }).eq('status', 'active').eq('type', type).order('created_at', { ascending: false }).range(from, to);
  }
  return query(q);
}

async function updateOffer(id, data) {
  return query(db => db.from('offers').update({ ...data, updated_at: new Date().toISOString() }).eq('id', id).select().single());
}

async function getOfferStats() {
  const [total, active] = await Promise.all([
    query(db => db.from('offers').select('id').eq('status', 'active')),
    query(db => db.from('offers').select('id')),
  ]);
  return { active: total.data?.length ?? 0, total: active.data?.length ?? 0 };
}

// ── Orders ──

async function createOrder(orderData) {
  return query(db => db.from('orders').insert(orderData).select().single());
}

async function getOrder(id) {
  return query(db => db.from('orders').select('*, offers(*, users!offers_user_id_fkey(username)), buyer:users!orders_buyer_id_fkey(username), seller:users!orders_seller_id_fkey(username)').eq('id', id).single());
}

async function getUserOrders(userId, page = 1, limit = 5) {
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  return query(db => db.from('orders').select('*', { count: 'exact' }).or(`buyer_id.eq.${userId},seller_id.eq.${userId}`).order('created_at', { ascending: false }).range(from, to));
}

async function updateOrder(id, data) {
  return query(db => db.from('orders').update({ ...data, updated_at: new Date().toISOString() }).eq('id', id).select().single());
}

async function getOrderStats() {
  const [completed, pending, canceled, volume, fees] = await Promise.all([
    query(db => db.from('orders').select('id').eq('status', 'completed')),
    query(db => db.from('orders').select('id').in('status', ['pending_seller_approval', 'pending_payment', 'payment_sent', 'pending_buyer_confirmation'])),
    query(db => db.from('orders').select('id').eq('status', 'canceled')),
    query(db => db.from('orders').select('amount').eq('status', 'completed')),
    query(db => db.from('orders').select('fee').eq('status', 'completed')),
  ]);
  const totalVolume = (volume.data || []).reduce((s, o) => s + parseFloat(o.amount || 0), 0);
  const totalFees = (fees.data || []).reduce((s, o) => s + parseFloat(o.fee || 0), 0);
  return {
    completed: completed.data?.length ?? 0,
    pending: pending.data?.length ?? 0,
    canceled: canceled.data?.length ?? 0,
    volume: totalVolume,
    fees: totalFees,
  };
}

// ── Referrals ──

async function createReferral(referrerId, referredId) {
  return query(db => db.from('referrals').insert({ referrer_id: referrerId, referred_id: referredId }).select().single());
}

async function getUserReferrals(userId) {
  return query(db => db.from('referrals').select('*, referred:users!referrals_referred_id_fkey(username, created_at)').eq('referrer_id', userId).order('created_at', { ascending: false }));
}

async function getReferralStats() {
  return query(db => db.from('referrals').select('id'));
}

// ── Tickets ──

async function createTicket(userId, subject) {
  return query(db => db.from('tickets').insert({ user_id: userId, subject }).select().single());
}

async function getTicket(id) {
  return query(db => db.from('tickets').select('*, ticket_messages(*)').eq('id', id).single());
}

async function getUserTickets(userId, page = 1, limit = 5) {
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  return query(db => db.from('tickets').select('*', { count: 'exact' }).eq('user_id', userId).order('created_at', { ascending: false }).range(from, to));
}

async function addTicketMessage(ticketId, userId, message, fileId = null, isAdmin = false) {
  return query(db => db.from('ticket_messages').insert({ ticket_id: ticketId, user_id: userId, message, file_id: fileId, is_admin: isAdmin }).select().single());
}

async function updateTicket(id, data) {
  return query(db => db.from('tickets').update({ ...data, updated_at: new Date().toISOString() }).eq('id', id).select().single());
}

// ── Notifications ──

async function getNotificationSettings(userId) {
  const result = await query(db => db.from('notification_settings').select('*').eq('user_id', userId).single());
  if (result.error && result.error.includes('No rows')) {
    const insertResult = await query(db => db.from('notification_settings').insert({ user_id: userId }).select().single());
    return insertResult;
  }
  return result;
}

async function updateNotificationSettings(userId, data) {
  return query(db => db.from('notification_settings').update({ ...data, updated_at: new Date().toISOString() }).eq('user_id', userId).select().single());
}

// ── Reviews ──

async function createReview(orderId, reviewerId, reviewedId, rating, comment = '') {
  return query(db => db.from('trade_reviews').insert({ order_id: orderId, reviewer_id: reviewerId, reviewed_id: reviewedId, rating, comment }).select().single());
}

async function getUserAverageRating(userId) {
  const result = await query(db => db.from('trade_reviews').select('rating').eq('reviewed_id', userId));
  if (!result.data || result.data.length === 0) return 0;
  const sum = result.data.reduce((s, r) => s + r.rating, 0);
  return Math.round((sum / result.data.length) * 100) / 100;
}

// ── Audit Logs ──

async function createAuditLog(adminId, action, targetType, targetId, details = null) {
  return query(db => db.from('audit_logs').insert({ admin_id: adminId, action, target_type: targetType, target_id: targetId, details }).select().single());
}

async function getAuditLogs(limit = 20) {
  return query(db => db.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(limit));
}

// ── Wallet Transactions ──

async function createWalletTransaction(data) {
  return query(db => db.from('wallet_transactions').insert(data).select().single());
}

async function updateWalletTransaction(id, data) {
  return query(db => db.from('wallet_transactions').update({ ...data, updated_at: new Date().toISOString() }).eq('id', id).select().single());
}

async function getUserWalletTransactions(userId, page = 1, limit = 10) {
  const from = (page - 1) * limit;
  const to = from + limit - 1;
  return query(db => db.from('wallet_transactions').select('*').eq('user_id', userId).order('created_at', { ascending: false }).range(from, to));
}

// ── Bot Settings ──

async function getBotSetting(key) {
  return query(db => db.from('bot_settings').select('value').eq('key', key).single());
}

async function setBotSetting(key, value) {
  return query(db => db.from('bot_settings').upsert({ key, value, updated_at: new Date().toISOString() }).select().single());
}

// ── Channel Membership ──

async function logChannelCheck(userId, isMember) {
  return query(db => db.from('channel_membership_checks').insert({ user_id: userId, is_member: isMember }));
}

// ── Initialize referral code for user ──

async function ensureReferralCode(userId) {
  const user = await getUser(userId);
  if (user.error || user.data?.referral_code) return user;
  const code = generateReferralCode(userId);
  return updateUser(userId, { referral_code: code });
}

module.exports = {
  upsertUser,
  getUser,
  updateUser,
  searchUsers,
  getUserStats,
  createOffer,
  getOffer,
  getOfferByNumber,
  getUserOffers,
  getActiveOffers,
  updateOffer,
  getOfferStats,
  createOrder,
  getOrder,
  getUserOrders,
  updateOrder,
  getOrderStats,
  createReferral,
  getUserReferrals,
  getReferralStats,
  createTicket,
  getTicket,
  getUserTickets,
  addTicketMessage,
  updateTicket,
  getNotificationSettings,
  updateNotificationSettings,
  createReview,
  getUserAverageRating,
  createAuditLog,
  getAuditLogs,
  createWalletTransaction,
  updateWalletTransaction,
  getUserWalletTransactions,
  getBotSetting,
  setBotSetting,
  logChannelCheck,
  ensureReferralCode,
};
