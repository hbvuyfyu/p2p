const db = require('../db/queries');
const env = require('../config/env');
const msg = require('../config/messages');
const { OFFER_TYPES, OFFER_STATUS, SESSION_STATES, PAYMENT_METHODS } = require('../config/constants');
const { fillTemplate, formatNumber } = require('../utils/helpers');
const { setSession, getSession, clearSession, updateSessionData } = require('../middleware/session');
const { paymentMethodsKeyboard, confirmCancelKeyboard, backHomeKeyboard, mainMenuKeyboard } = require('../keyboards/keyboards');
const logger = require('../utils/logger');

async function startBuyFlow(ctx) {
  const userId = ctx.from.id;
  setSession(userId, SESSION_STATES.BUY_PRICE, { type: OFFER_TYPES.BUY, paymentMethods: [] });
  await ctx.reply(msg.buyFlow.header, { reply_markup: backHomeKeyboard() });
}

async function handleBuyPrice(ctx) {
  const userId = ctx.from.id;
  const price = parseFloat(ctx.message.text);

  if (isNaN(price) || price <= 0) {
    await ctx.reply(msg.invalidInput);
    return;
  }

  updateSessionData(userId, { price });
  setSession(userId, SESSION_STATES.BUY_MIN, getSession(userId).data);
  await ctx.reply(msg.buyFlow.enterMin, { reply_markup: backHomeKeyboard() });
}

async function handleBuyMin(ctx) {
  const userId = ctx.from.id;
  const min = parseFloat(ctx.message.text);

  if (isNaN(min) || min <= 0) {
    await ctx.reply(msg.invalidInput);
    return;
  }

  updateSessionData(userId, { minAmount: min });
  setSession(userId, SESSION_STATES.BUY_MAX, getSession(userId).data);
  await ctx.reply(msg.buyFlow.enterMax, { reply_markup: backHomeKeyboard() });
}

async function handleBuyMax(ctx) {
  const userId = ctx.from.id;
  const session = getSession(userId);
  const max = parseFloat(ctx.message.text);

  if (isNaN(max) || max <= 0 || max < session.data.minAmount) {
    await ctx.reply('⚠️ الحد الأقصى يجب أن يكون أكبر من الحد الأدنى.');
    return;
  }

  updateSessionData(userId, { maxAmount: max });
  setSession(userId, SESSION_STATES.BUY_PAYMENT, getSession(userId).data);
  await ctx.reply(msg.buyFlow.selectPayment, { reply_markup: paymentMethodsKeyboard([], 'pay_buy_') });
}

async function handleBuyPaymentToggle(ctx, method) {
  const userId = ctx.from.id;
  const session = getSession(userId);
  const methods = [...(session.data.paymentMethods || [])];

  const idx = methods.indexOf(method);
  if (idx >= 0) methods.splice(idx, 1);
  else methods.push(method);

  updateSessionData(userId, { paymentMethods: methods });
  await ctx.reply(msg.buyFlow.selectPayment, { reply_markup: paymentMethodsKeyboard(methods, 'pay_buy_') });
}

async function handleBuyPaymentDone(ctx) {
  const userId = ctx.from.id;
  const session = getSession(userId);

  if (!session.data.paymentMethods || session.data.paymentMethods.length === 0) {
    await ctx.reply('⚠️ يرجى اختيار طريقة دفع واحدة على الأقل.');
    return;
  }

  const pmLabels = session.data.paymentMethods.map(m => PAYMENT_METHODS[m] || m).join('، ');
  const summary = fillTemplate(msg.buyFlow.summary, {
    price: formatNumber(session.data.price),
    minAmount: formatNumber(session.data.minAmount),
    maxAmount: formatNumber(session.data.maxAmount),
    paymentMethods: pmLabels,
  });

  setSession(userId, 'confirm_buy', session.data);
  await ctx.reply(summary, { reply_markup: confirmCancelKeyboard('confirm_buy', 'cancel_buy') });
}

async function confirmBuyOffer(ctx) {
  const userId = ctx.from.id;
  const session = getSession(userId);

  try {
    const offer = await db.createOffer({
      user_id: userId,
      type: OFFER_TYPES.BUY,
      price: session.data.price,
      min_amount: session.data.minAmount,
      max_amount: session.data.maxAmount,
      payment_methods: session.data.paymentMethods,
      status: OFFER_STATUS.ACTIVE,
    });

    if (offer.error) {
      await ctx.reply(msg.error);
      clearSession(userId);
      return;
    }

    // Publish to channel
    await publishOfferToChannel(ctx, offer.data);

    const confirmation = fillTemplate(msg.buyFlow.confirmed, { offerId: offer.data.offer_number });
    await ctx.reply(confirmation, { reply_markup: mainMenuKeyboard() });
    clearSession(userId);
  } catch (err) {
    logger.error('Create buy offer failed', { error: err.message, userId });
    await ctx.reply(msg.error);
    clearSession(userId);
  }
}

async function cancelBuyOffer(ctx) {
  const userId = ctx.from.id;
  clearSession(userId);
  await ctx.reply(msg.buyFlow.canceled, { reply_markup: mainMenuKeyboard() });
}

async function publishOfferToChannel(ctx, offer) {
  try {
    const user = await db.getUser(offer.user_id);
    const rating = user.data?.rating || 0;
    const trades = user.data?.total_trades || 0;
    const pmLabels = offer.payment_methods.map(m => PAYMENT_METHODS[m] || m).join('، ');
    const typeLabel = offer.type === 'buy' ? 'شراء' : 'بيع';

    const channelMsg = fillTemplate(msg.channelOffer, {
      offerId: offer.offer_number,
      type: typeLabel,
      min: formatNumber(offer.min_amount),
      max: formatNumber(offer.max_amount),
      price: formatNumber(offer.price),
      paymentMethods: pmLabels,
      merchant: user.data?.username || 'مستخدم',
      rating,
      trades,
      fee: env.FEE_PERCENT,
    });

    const { channelOfferKeyboard } = require('../keyboards/keyboards');
    const result = await ctx.api.sendMessage(
      env.CHANNEL_USERNAME,
      channelMsg,
      { reply_markup: channelOfferKeyboard(offer.offer_number) }
    );

    // Save channel message ID
    await db.updateOffer(offer.id, { channel_message_id: result.message_id });
  } catch (err) {
    logger.error('Publish to channel failed', { error: err.message, offerId: offer.id });
  }
}

module.exports = {
  startBuyFlow,
  handleBuyPrice,
  handleBuyMin,
  handleBuyMax,
  handleBuyPaymentToggle,
  handleBuyPaymentDone,
  confirmBuyOffer,
  cancelBuyOffer,
  publishOfferToChannel,
};
