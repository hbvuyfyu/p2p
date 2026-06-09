const { createClient } = require('@supabase/supabase-js');
const env = require('../config/env');
const logger = require('../utils/logger');

const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function query(fn) {
  try {
    const result = await fn(supabase);
    if (result.error) {
      logger.error('DB error', { error: result.error.message, code: result.error.code });
      return { data: null, error: result.error.message };
    }
    return { data: result.data, error: null };
  } catch (err) {
    logger.error('DB exception', { error: err.message });
    return { data: null, error: err.message };
  }
}

module.exports = { supabase, query };
