const dotenv = require('dotenv');
dotenv.config();

const required = ['BOT_TOKEN', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'];
const missing = required.filter(k => !process.env[k]);
if (missing.length) {
  console.error(`Missing required env vars: ${missing.join(', ')}`);
  process.exit(1);
}

module.exports = {
  BOT_TOKEN: process.env.BOT_TOKEN,
  DATABASE_URL: process.env.DATABASE_URL,
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  ADMIN_IDS: (process.env.ADMIN_IDS || '').split(',').map(Number).filter(Boolean),
  CHANNEL_URL: process.env.CHANNEL_URL || 'https://t.me/hdbxbxbbxibxb',
  CHANNEL_USERNAME: process.env.CHANNEL_USERNAME || '@hdbxbxbbxibxb',
  ESCROW_WALLET_ADDRESS: process.env.ESCROW_WALLET_ADDRESS || '',
  WALLET_API_KEY: process.env.WALLET_API_KEY || '',
  WALLET_API_SECRET: process.env.WALLET_API_SECRET || '',
  WALLET_API_BASE_URL: process.env.WALLET_API_BASE_URL || '',
  BOT_USERNAME: process.env.BOT_USERNAME || '',
  SUPPORT_USERNAME: process.env.SUPPORT_USERNAME || '',
  FEE_PERCENT: parseFloat(process.env.FEE_PERCENT) || 1,
  ESCROW_FEE_PERCENT: parseFloat(process.env.ESCROW_FEE_PERCENT) || 1,
  APP_NAME: process.env.APP_NAME || 'USDT P2P',
  NODE_ENV: process.env.NODE_ENV || 'development',
  SESSION_SECRET: process.env.SESSION_SECRET || 'change-me',
  WEBHOOK_URL: process.env.WEBHOOK_URL || '',
  PORT: parseInt(process.env.PORT) || 3000,
};
