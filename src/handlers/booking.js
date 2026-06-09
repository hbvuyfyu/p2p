const db = require('../db/queries');
const env = require('../config/env');
const msg = require('../config/messages');
const { ORDER_STATUS, SESSION_STATES, PAYMENT_METHODS, OFFER_STATUS } = require('../config/constants');
const { fillTemplate, formatNumber } = require('../utils/helpers');
const { setSession, getSession, clearSession, updateSessionData } = require('../middleware/session');
const {
  singlePaymentMethodsKeyboard,
  confirmCancelKeyboard,
  backHomeKeyboard,
  mainMenuKeyboard,
  sellerApprovalKeyboard,
  sellerConfirmReceiptKeyboard,
  ratingKeyboard,
} = require('../keyboards/keyboards');
const logger = require('../utils/logger');

async function startBooking(ctx, offerNumber) {
  const userId = ctx.from.id;
  const offer = await db.getOfferByNumber(parseInt(offerNumber));

  if (offer.error || !offer.data) {
    await ctx.reply('⚠️ العرض غير موجود.');
    return;
  }

  if (offer.data.user_id === userId) {
    await ctx.reply('⚠️ لا يمكنك حجز عرضك الخاص.');
    return;
  }

  if (offer.data.status !== OFFER_STATUS.ACTIVE) {
    await ctx.reply('⚠️ هذا العرض غير متاح للحجز.');
    return;
  }

  const typeLabel = offer.data.type === 'buy' ? 'شراء' : 'بيع';
  setSession(userId, SESSION_STATES.BOOK_AMOUNT, { offerId: offer.data.id, offerNumber: offer.data.offer_number, offerType: offer.data.type });

  await ctx.reply(
    `📋 تفاصيل العرض #${offer.data.offer_number}\n\n📊 النوع: ${typeLabel} USDT\n💵 الكمية: ${formatNumber(offer.data.min_amount)} → ${formatNumber(offer.data.max_amount)} USDT\n💲 السعر: ${formatNumber(offer.data.price)}\n\n${fillTemplate(msg.booking.enterAmount, { type: typeLabel })}`,
    { reply_markup: backHomeKeyboard() }
  );
}

async function handleBookAmount(ctx) {
  const userId = ctx.from.id;
  const session = getSession(userId);
  const amount = parseFloat(ctx.message.text);

  if (isNaN(amount) || amount <= 0) {
    await ctx.reply(msg.invalidInput);
    return;
  }

  const offer = await db.getOffer(session.data.offerId);
  if (offer.error || !offer.data) {
    await ctx.reply(msg.error);
    clearSession(userId);
    return;
  }

  if (amount < offer.data.min_amount || amount > offer.data.max_amount) {
    await ctx.reply(fillTemplate(msg.booking.amountOutOfRange, {
      min: formatNumber(offer.data.min_amount),
      max: formatNumber(offer.data.max_amount),
    }));
    return;
  }

  updateSessionData(userId, { amount });
  setSession(userId, SESSION_STATES.BOOK_PAYMENT, getSession(userId).data);

  await ctx.reply(msg.booking.selectPayment, {
    reply_markup: singlePaymentMethodsKeyboard(offer.data.payment_methods, 'spay_'),
  });
}

async function handleBookPayment(ctx, method) {
  const userId = ctx.from.id;
  const session = getSession(userId);
  const offer = await db.getOffer(session.data.offerId);

  if (offer.error || !offer.data) {
    await ctx.reply(msg.error);
    clearSession(userId);
    return;
  }

  const total = session.data.amount * offer.data.price;
  const fee = total * (env.FEE_PERCENT / 100);
  const typeLabel = offer.data.type === 'buy' ? 'شراء' : 'بيع';
  const pmLabel = PAYMENT_METHODS[method] || method;

  const summary = fillTemplate(msg.booking.summary, {
    offerId: offer.data.offer_number,
    type: typeLabel,
    amount: formatNumber(session.data.amount),
    price: formatNumber(offer.data.price),
    total: formatNumber(total),
    paymentMethod: pmLabel,
    fee: env.FEE_PERCENT,
  });

  updateSessionData(userId, { paymentMethod: method, total, fee });
  setSession(userId, 'confirm_booking', getSession(userId).data);

  await ctx.reply(summary, {
    reply_markup: confirmCancelKeyboard('confirm_booking', 'cancel_booking'),
  });
}

async function confirmBooking(ctx) {
  const userId = ctx.from.id;
  const session = getSession(userId);
  const offer = await db.getOffer(session.data.offerId);

  if (offer.error || !offer.data) {
    await ctx.reply(msg.error);
    clearSession(userId);
    return;
  }

  try {
    const buyerId = offer.data.type === 'buy' ? offer.data.user_id : userId;
    const sellerId = offer.data.type === 'sell' ? offer.data.user_id : userId;

    const order = await db.createOrder({
      offer_id: offer.data.id,
      buyer_id: buyerId,
      seller_id: sellerId,
      amount: session.data.amount,
      price: offer.data.price,
      total: session.data.total,
      fee: session.data.fee,
      payment_method: session.data.paymentMethod,
      status: ORDER_STATUS.PENDING_SELLER_APPROVAL,
    });

    if (order.error) {
      await ctx.reply(msg.error);
      clearSession(userId);
      return;
    }

    // Mark offer as booked
    await db.updateOffer(offer.data.id, { status: OFFER_STATUS.BOOKED });

    // Notify buyer
    await ctx.reply(fillTemplate(msg.booking.confirmed, {}), { reply_markup: mainMenuKeyboard() });

    // Notify seller
    const pmLabel = PAYMENT_METHODS[session.data.paymentMethod] || session.data.paymentMethod;
    await ctx.api.sendMessage(
      sellerId,
      fillTemplate(msg.booking.sellerNotify, {
        offerId: offer.data.offer_number,
        amount: formatNumber(session.data.amount),
        paymentMethod: pmLabel,
      }),
      { reply_markup: sellerApprovalKeyboard(order.data.id) }
    );

    clearSession(userId);
  } catch (err) {
    logger.error('Confirm booking failed', { error: err.message, userId });
    await ctx.reply(msg.error);
    clearSession(userId);
  }
}

async function cancelBooking(ctx) {
  const userId = ctx.from.id;
  clearSession(userId);
  await ctx.reply('❌ تم إلغاء الحجز.', { reply_markup: mainMenuKeyboard() });
}

// ── Seller Approval ──

async function sellerApprove(ctx, orderId) {
  const order = await db.getOrder(orderId);
  if (order.error || !order.data) {
    await ctx.reply(msg.error);
    return;
  }

  await db.updateOrder(orderId, { status: ORDER_STATUS.PENDING_PAYMENT });

  // Send escrow deposit instructions to seller (for sell offers) or buyer (for buy offers)
  const isSellOffer = order.data.offers?.type === 'sell';
  const depositorId = isSellOffer ? order.data.seller_id : order.data.buyer_id;

  await ctx.api.sendMessage(
    depositorId,
    fillTemplate(msg.escrow.depositInfo, {
      amount: formatNumber(order.data.amount),
      walletAddress: env.ESCROW_WALLET_ADDRESS,
    }),
    { reply_markup: { inline_keyboard: [[{ text: msg.escrow.confirmDeposit, callback_data: `confirm_deposit_${orderId}` }]] } }
  );

  // Notify the other party
  const otherId = isSellOffer ? order.data.buyer_id : order.data.seller_id;
  await ctx.api.sendMessage(otherId, msg.booking.pendingApproval);
}

async function sellerReject(ctx, orderId) {
  const order = await db.getOrder(orderId);
  if (order.error || !order.data) return;

  await db.updateOrder(orderId, { status: ORDER_STATUS.REJECTED });

  // Reactivate the offer
  await db.updateOffer(order.data.offer_id, { status: OFFER_STATUS.ACTIVE });

  await ctx.api.sendMessage(order.data.buyer_id, '❌ تم رفض طلبك من صاحب العرض.');
  await ctx.reply('❌ تم رفض الطلب.');
}

// ── Escrow Flow ──

async function confirmDeposit(ctx, orderId) {
  const userId = ctx.from.id;
  await db.updateOrder(orderId, { status: ORDER_STATUS.PAYMENT_SENT });

  await ctx.reply(msg.escrow.depositConfirmed);

  // Ask seller for wallet address
  const order = await db.getOrder(orderId);
  if (order.data) {
    setSession(userId, SESSION_STATES.ENTER_WALLET, { orderId });
    await ctx.api.sendMessage(
      order.data.seller_id,
      msg.escrow.enterWallet,
      { reply_markup: backHomeKeyboard() }
    );
  }
}

async function handleWalletInput(ctx) {
  const userId = ctx.from.id;
  const session = getSession(userId);
  const wallet = ctx.message.text.trim();

  if (!wallet || wallet.length < 20) {
    await ctx.reply('⚠️ عنوان المحفظة غير صالح. يرجى إدخال عنوان BEP20 صحيح.');
    return;
  }

  const order = await db.getOrder(session.data.orderId);
  if (order.error || !order.data) {
    await ctx.reply(msg.error);
    clearSession(userId);
    return;
  }

  await db.updateOrder(session.data.orderId, { seller_wallet: wallet });

  // Notify buyer to make payment
  await ctx.api.sendMessage(
    order.data.buyer_id,
    msg.escrow.buyerPaymentInfo,
    { reply_markup: backHomeKeyboard('upload_proof_' + session.data.orderId) }
  );

  clearSession(userId);
  await ctx.reply('✅ تم حفظ عنوان المحفظة.');
}

async function handlePaymentProof(ctx, orderId) {
  const userId = ctx.from.id;
  const fileId = ctx.message.photo?.[ctx.message.photo.length - 1]?.file_id || ctx.message.document?.file_id;

  if (!fileId) {
    await ctx.reply('⚠️ يرجى إرسال صورة أو ملف كإثبات دفع.');
    return;
  }

  await db.updateOrder(orderId, {
    status: ORDER_STATUS.PENDING_BUYER_CONFIRMATION,
    payment_proof_file_id: fileId,
  });

  const order = await db.getOrder(orderId);

  // Notify seller
  await ctx.api.sendMessage(
    order.data.seller_id,
    msg.escrow.proofReceived,
    { reply_markup: sellerConfirmReceiptKeyboard(orderId) }
  );

  await ctx.reply(msg.escrow.proofReceived);
}

async function confirmReceipt(ctx, orderId) {
  const order = await db.getOrder(orderId);
  if (order.error || !order.data) {
    await ctx.reply(msg.error);
    return;
  }

  // Ask buyer for wallet address
  setSession(order.data.buyer_id, SESSION_STATES.ENTER_BUYER_WALLET, { orderId });
  await ctx.api.sendMessage(
    order.data.buyer_id,
    msg.escrow.enterBuyerWallet,
    { reply_markup: backHomeKeyboard() }
  );

  await ctx.reply(msg.escrow.receiptConfirmed);
}

async function rejectReceipt(ctx, orderId) {
  const order = await db.getOrder(orderId);
  if (order.error || !order.data) return;

  await db.updateOrder(orderId, { status: ORDER_STATUS.DISPUTED });
  await ctx.reply(msg.escrow.receiptRejected);
  await ctx.api.sendMessage(order.data.buyer_id, '⚠️ تم رفض إثبات الدفع. سيتم مراجعة الأمر من قبل الإدارة.');
}

async function handleBuyerWalletInput(ctx) {
  const userId = ctx.from.id;
  const session = getSession(userId);
  const wallet = ctx.message.text.trim();

  if (!wallet || wallet.length < 20) {
    await ctx.reply('⚠️ عنوان المحفظة غير صالح. يرجى إدخال عنوان BEP20 صحيح.');
    return;
  }

  const order = await db.getOrder(session.data.orderId);
  if (order.error || !order.data) {
    await ctx.reply(msg.error);
    clearSession(userId);
    return;
  }

  await db.updateOrder(session.data.orderId, { buyer_wallet: wallet, status: ORDER_STATUS.COMPLETED });

  // Mark offer as completed
  await db.updateOffer(order.data.offer_id, { status: OFFER_STATUS.COMPLETED });

  // Update trade counts
  await db.updateUser(order.data.buyer_id, { total_trades: (await db.getUser(order.data.buyer_id)).data.total_trades + 1 });
  await db.updateUser(order.data.seller_id, { total_trades: (await db.getUser(order.data.seller_id)).data.total_trades + 1 });

  // Create wallet transaction records
  await db.createWalletTransaction({
    user_id: order.data.buyer_id,
    order_id: session.data.orderId,
    type: 'withdraw',
    amount: order.data.amount,
    status: 'confirmed',
  });

  await db.createWalletTransaction({
    user_id: order.data.seller_id,
    order_id: session.data.orderId,
    type: 'fee',
    amount: order.data.fee,
    status: 'confirmed',
  });

  // Notify both parties
  await ctx.reply(fillTemplate(msg.escrow.transferComplete, {
    amount: formatNumber(order.data.amount),
    txHash: 'pending',
  }));

  await ctx.api.sendMessage(order.data.seller_id, '✅ تم إتمام الصفقة بنجاح!');

  // Request ratings
  await ctx.api.sendMessage(
    order.data.buyer_id,
    msg.review.rateSeller,
    { reply_markup: ratingKeyboard(session.data.orderId, 'rate_seller_') }
  );

  await ctx.api.sendMessage(
    order.data.seller_id,
    msg.review.rateBuyer,
    { reply_markup: ratingKeyboard(session.data.orderId, 'rate_buyer_') }
  );

  clearSession(userId);
}

// ── Rating ──

async function handleRating(ctx, orderId, reviewedId, rating) {
  const userId = ctx.from.id;
  await db.createReview(orderId, userId, reviewedId, rating);

  // Update user rating
  const avgRating = await db.getUserAverageRating(reviewedId);
  await db.updateUser(reviewedId, { rating: avgRating });

  await ctx.reply(msg.review.thanks, { reply_markup: mainMenuKeyboard() });
}

module.exports = {
  startBooking,
  handleBookAmount,
  handleBookPayment,
  confirmBooking,
  cancelBooking,
  sellerApprove,
  sellerReject,
  confirmDeposit,
  handleWalletInput,
  handlePaymentProof,
  confirmReceipt,
  rejectReceipt,
  handleBuyerWalletInput,
  handleRating,
};
