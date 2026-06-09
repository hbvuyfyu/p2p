const db = require('../db/queries');
const env = require('../config/env');
const msg = require('../config/messages');
const { OFFER_TYPES, OFFER_STATUS, SESSION_STATES, PAYMENT_METHODS } = require('../config/constants');
const { fillTemplate, formatNumber } = require('../utils/helpers');
const { setSession, getSession, clearSession, updateSessionData } = require('../middleware/session');
const { paymentMethodsKeyboard, confirmCancelKeyboard, mainMenuKeyboard, backHomeKeyboard } = require('../keyboards/keyboards');
const { publishOfferToChannel } = require('./buy');
const logger = require('../utils/logger');

async function startSellFlow(ctx) {
  const userId = ctx.from.id;
  setSession(userId, SESSION_STATES.SELL_PRICE, { type: OFFER_TYPES.SELL, paymentMethods: [] });
  await ctx.reply(msg.sellFlow.header, { reply_markup: backHomeKeyboard() });
}

async function handleSellPrice(ctx) {
  const userId = ctx.from.id;
  const price = parseFloat(ctx.message.text);

  if (isNaN(price) || price <= 0) {
    await ctx.reply(msg.invalidInput);
    return;
  }

  updateSessionData(userId, { price });
  setSession(userId, SESSION_STATES.SELL_MIN, getSession(userId).data);
  await ctx.reply(msg.sellFlow.enterMin, { reply_markup: backHomeKeyboard() });
}

async function handleSellMin(ctx) {
  const userId = ctx.from.id;
  const min = parseFloat(ctx.message.text);

  if (isNaN(min) || min <= 0) {
    await ctx.reply(msg.invalidInput);
    return;
  }

  updateSessionData(userId, { minAmount: min });
  setSession(userId, SESSION_STATES.SELL_MAX, getSession(userId).data);
  await ctx.reply(msg.sellFlow.enterMax, { reply_markup: backHomeKeyboard() });
}

async function handleSellMax(ctx) {
  const userId = ctx.from.id;
  const session = getSession(userId);
  const max = parseFloat(ctx.message.text);

  if (isNaN(max) || max <= 0 || max < session.data.minAmount) {
    await ctx.reply('⚠️ الحد الأقصى يجب أن يكون أكبر من الحد الأدنى.');
    return;
  }

  updateSessionData(userId, { maxAmount: max });
  setSession(userId, SESSION_STATES.SELL_PAYMENT, getSession(userId).data);
  await ctx.reply(msg.sellFlow.selectPayment, { reply_markup: paymentMethodsKeyboard([], 'pay_sell_') });
}

async function handleSellPaymentToggle(ctx, method) {
  const userId = ctx.from.id;
  const session = getSession(userId);
  const methods = [...(session.data.paymentMethods || [])];

  const idx = methods.indexOf(method);
  if (idx >= 0) methods.splice(idx, 1);
  else methods.push(method);

  updateSessionData(userId, { paymentMethods: methods });
  await ctx.reply(msg.sellFlow.selectPayment, { reply_markup: paymentMethodsKeyboard(methods, 'pay_sell_') });
}

async function handleSellPaymentDone(ctx) {
  const userId = ctx.from.id;
  const session = getSession(userId);

  if (!session.data.paymentMethods || session.data.paymentMethods.length === 0) {
    await ctx.reply('⚠️ يرجى اختيار طريقة دفع واحدة على الأقل.');
    return;
  }

  const pmLabels = session.data.paymentMethods.map(m => PAYMENT_METHODS[m] || m).join('، ');
  const summary = fillTemplate(msg.sellFlow.summary, {
    price: formatNumber(session.data.price),
    minAmount: formatNumber(session.data.minAmount),
    maxAmount: formatNumber(session.data.maxAmount),
    paymentMethods: pmLabels,
  });

  setSession(userId, 'confirm_sell', session.data);
  await ctx.reply(summary, { reply_markup: confirmCancelKeyboard('confirm_sell', 'cancel_sell') });
}

async function confirmSellOffer(ctx) {
  const userId = ctx.from.id;
  const session = getSession(userId);

  try {
    const offer = await db.createOffer({
      user_id: userId,
      type: OFFER_TYPES.SELL,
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

    await publishOfferToChannel(ctx, offer.data);

    const confirmation = fillTemplate(msg.sellFlow.confirmed, { offerId: offer.data.offer_number });
    await ctx.reply(confirmation, { reply_markup: mainMenuKeyboard() });
    clearSession(userId);
  } catch (err) {
    logger.error('Create sell offer failed', { error: err.message, userId });
    await ctx.reply(msg.error);
    clearSession(userId);
  }
}

async function cancelSellOffer(ctx) {
  const userId = ctx.from.id;
  clearSession(userId);
  await ctx.reply(msg.sellFlow.canceled, { reply_markup: mainMenuKeyboard() });
}

module.exports = {
  startSellFlow,
  handleSellPrice,
  handleSellMin,
  handleSellMax,
  handleSellPaymentToggle,
  handleSellPaymentDone,
  confirmSellOffer,
  cancelSellOffer,
};
