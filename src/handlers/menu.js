const { mainMenuKeyboard } = require('../keyboards/keyboards');
const msg = require('../config/messages');

async function showMainMenu(ctx) {
  await ctx.reply(msg.mainMenu, { reply_markup: mainMenuKeyboard() });
}

module.exports = { showMainMenu };
