const PAYMENT_METHODS = {
  mtn_cash: 'MTN كاش',
  syriatel_cash: 'سرياتيل كاش',
  alfouad: 'الفؤاد',
  alharm: 'الهرم',
  sham_cash_syp: 'شام كاش (ليرة سورية)',
  sham_cash_usd: 'شام كاش (دولار)',
};

const OFFER_TYPES = {
  BUY: 'buy',
  SELL: 'sell',
};

const OFFER_STATUS = {
  ACTIVE: 'active',
  BOOKED: 'booked',
  COMPLETED: 'completed',
  CANCELED: 'canceled',
  ARCHIVED: 'archived',
};

const ORDER_STATUS = {
  DRAFT: 'draft',
  PENDING_REVIEW: 'pending_review',
  PENDING_SELLER_APPROVAL: 'pending_seller_approval',
  PENDING_PAYMENT: 'pending_payment',
  PAYMENT_SENT: 'payment_sent',
  PENDING_BUYER_CONFIRMATION: 'pending_buyer_confirmation',
  COMPLETED: 'completed',
  CANCELED: 'canceled',
  DISPUTED: 'disputed',
  REJECTED: 'rejected',
};

const USER_STATUS = {
  ACTIVE: 'active',
  BLOCKED: 'blocked',
  SUSPENDED: 'suspended',
};

const TICKET_STATUS = {
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
};

const SESSION_STATES = {
  BUY_PRICE: 'buy_price',
  BUY_MIN: 'buy_min',
  BUY_MAX: 'buy_max',
  BUY_PAYMENT: 'buy_payment',
  SELL_PRICE: 'sell_price',
  SELL_MIN: 'sell_min',
  SELL_MAX: 'sell_max',
  SELL_PAYMENT: 'sell_payment',
  BOOK_AMOUNT: 'book_amount',
  BOOK_PAYMENT: 'book_payment',
  ENTER_WALLET: 'enter_wallet',
  ENTER_BUYER_WALLET: 'enter_buyer_wallet',
  SUPPORT_MESSAGE: 'support_message',
  ADMIN_SEARCH: 'admin_search',
  ADMIN_ADD_ADMIN: 'admin_add_admin',
  ADMIN_EDIT_BALANCE: 'admin_edit_balance',
  ADMIN_BROADCAST: 'admin_broadcast',
};

const PAGINATION_SIZE = 5;

module.exports = {
  PAYMENT_METHODS,
  OFFER_TYPES,
  OFFER_STATUS,
  ORDER_STATUS,
  USER_STATUS,
  TICKET_STATUS,
  SESSION_STATES,
  PAGINATION_SIZE,
};
