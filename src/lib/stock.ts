// How many pieces count as «закінчується»: the product page's «Залишилось N шт.», the admin home's «Закінчуються» list
// and the managers' Telegram alert (lib/stock.server) use this one number. Plain TypeScript, safe in the browser.
export const LOW_STOCK = 5
