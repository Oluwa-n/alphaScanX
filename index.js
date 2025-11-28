//require('dotenv').config();
const TelegramBot = require("node-telegram-bot-api");
const axios = require("axios");
require("dotenv").config();

const token = process.env.TELEGRAM_TOKEN;
const cmcApiKey = process.env.CMC_API_KEY;
const adminChatId = process.env.ADMIN_CHAT_ID;

const bot = new TelegramBot(token, { polling: true });

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// /start
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  const name = msg.from.first_name || "Sniper";

  const message = `🚀 *Welcome ${name}!*  
I'm your *Alpha Catcher Bot*, sniffing out degen plays and hidden gems.

Use /help to see what I can do.`;
  bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
});

// /help
bot.onText(/\/help/, (msg) => {
  const chatId = msg.chat.id;

  const message = `🛠 *Commands Available:*

/start – Start the bot  
/help – Show this message  
/scan – Choose where to scan trending coins`;

  bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
});

// /scan
bot.onText(/\/scan/, (msg) => {
  const chatId = msg.chat.id;

  const opts = {
    reply_markup: {
      inline_keyboard: [
        [
          { text: "🔎 CoinGecko", callback_data: "scan_coingecko" },
          { text: "📊 CoinMarketCap", callback_data: "scan_cmc" },
        ],
      ],
    },
  };

  bot.sendMessage(chatId, "🤖 Choose your alpha source:", opts);
});

// Handle scan selections
bot.on("callback_query", async (query) => {
  const chatId = query.message.chat.id;
  const action = query.data;

  try {
    if (action === "scan_coingecko") {
      await scanCoinGecko(chatId);
    } else if (action === "scan_cmc") {
      await scanCoinMarketCap(chatId);
    } else {
      bot.sendMessage(chatId, "❌ Unknown option.");
    }

    bot.answerCallbackQuery({ callback_query_id: query.id }).catch(() => {});
  } catch (err) {
    console.error(err);
    bot.sendMessage(chatId, "❌ Error processing your request.");
  }
});

// === CoinGecko Trending ===
async function scanCoinGecko(chatId) {
  try {
    const trendingRes = await axios.get("https://api.coingecko.com/api/v3/search/trending");
    const coins = trendingRes.data.coins;

    if (!coins || coins.length === 0) {
      return bot.sendMessage(chatId, "❌ No trending coins found.");
    }

    let message = `🔎 *CoinGecko Trending Now:*\n\n`;

    for (let i = 0; i < Math.min(coins.length, 5); i++) {
      const coinId = coins[i].item.id;
      await delay(1200);

      const detailRes = await axios.get(`https://api.coingecko.com/api/v3/coins/${coinId}`);
      const data = detailRes.data;
      const market = data.market_data;

      const emoji = ["🔥", "🚀", "💎", "📈", "🧠"][i];
      const change = market.price_change_percentage_24h?.toFixed(2) || "0";
      const logo = data.image?.thumb || "";
      const upDown = change >= 0 ? "🟢" : "🔴";

      message += `${emoji} *${data.name} (${data.symbol.toUpperCase()})*\n`;
      message += `🪙 $${market.current_price.usd.toLocaleString()} | ${upDown} 24h: ${change}%\n`;
      message += `[📊 Chart](https://www.coingecko.com/en/coins/${coinId})\n\n`;
    }

    bot.sendMessage(chatId, message, {
      parse_mode: "Markdown",
      disable_web_page_preview: false,
    });
  } catch (err) {
    console.error("CoinGecko Error:", err.message);
    bot.sendMessage(chatId, "❌ Failed to fetch CoinGecko data.");
  }
}

// === CoinMarketCap Top Gainers ===
async function scanCoinMarketCap(chatId) {
  try {
    const url = "https://pro-api.coinmarketcap.com/v1/cryptocurrency/listings/latest?limit=5&sort=percent_change_24h";
    const res = await axios.get(url, {
      headers: { "X-CMC_PRO_API_KEY": cmcApiKey },
    });

    const coins = res.data.data;
    let message = `📊 *Top Gainers on CoinMarketCap:*\n\n`;

    coins.forEach((coin, i) => {
      const emoji = ["🔥", "🚀", "💎", "📈", "🧠"][i];
      const change = coin.quote.USD.percent_change_24h.toFixed(2);
      const price = coin.quote.USD.price.toFixed(4);
      const upDown = change >= 0 ? "🟢" : "🔴";

      message += `${emoji} *${coin.name} (${coin.symbol})*\n`;
      message += `🪙 $${price} | ${upDown} 24h: ${change}%\n\n`;
    });

    bot.sendMessage(chatId, message, { parse_mode: "Markdown" });
  } catch (err) {
    console.error("CMC Error:", err.message);
    bot.sendMessage(chatId, "❌ Failed to fetch CoinMarketCap data.");
  }
}

// === AUTO SCAN EVERY 30 MINS ===
setInterval(async () => {
  if (!adminChatId) return;
  bot.sendMessage(adminChatId, "⏱ Auto-Scan: Fetching latest alpha...");
  await scanCoinGecko(adminChatId);
  await delay(2000); // small delay to avoid spam
  await scanCoinMarketCap(adminChatId);
}, 30 * 60 * 1000); // every 30 mins
