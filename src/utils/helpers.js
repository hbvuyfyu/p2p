const { v4: uuidv4 } = require('uuid');

function generateReferralCode(userId) {
  return Buffer.from(`ref-${userId}-${Date.now()}`).toString('base64url').slice(0, 12);
}

function formatNumber(num) {
  return Number(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
}

function fillTemplate(template, data) {
  return template.replace(/\{(\w+)\}/g, (_, key) => data[key] !== undefined ? data[key] : `{${key}}`);
}

function validateAmount(input, min, max) {
  const num = parseFloat(input);
  if (isNaN(num) || num <= 0) return { valid: false, error: 'invalid' };
  if (min !== undefined && num < min) return { valid: false, error: 'too_low' };
  if (max !== undefined && num > max) return { valid: false, error: 'too_high' };
  return { valid: true, value: num };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function escapeMarkdown(text) {
  if (!text) return '';
  return text.replace(/[_*[\]()~`>#+\-=|{}.!]/g, '\\$&');
}

module.exports = {
  generateReferralCode,
  formatNumber,
  fillTemplate,
  validateAmount,
  sleep,
  escapeMarkdown,
};
