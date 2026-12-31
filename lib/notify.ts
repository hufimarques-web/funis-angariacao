// Notificação instantânea no telemóvel quando entra um lead ("tipo Shopify").
// Dispara assim que a candidatura é capturada — independente do CRM.
//
// Escolhe UMA das vias (ou as duas) pondo as variáveis na Vercel do funil:
//
//  Telegram (gratuito, funciona em qualquer telemóvel):
//    TELEGRAM_BOT_TOKEN = token do bot (via @BotFather)
//    TELEGRAM_CHAT_ID   = o teu id (via @userinfobot). É preciso dares /start ao bot 1x.
//
//  Pushover (app ~5€, com som personalizável):
//    PUSHOVER_TOKEN = token da aplicação (criada em pushover.net)
//    PUSHOVER_USER  = a tua user key
//
// Sem variáveis, não faz nada (o funil continua a funcionar na mesma).

const timeout = () => AbortSignal.timeout(4000);

async function telegram(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }),
    signal: timeout(),
  }).catch(() => {});
}

async function pushover(text: string, title: string): Promise<void> {
  const token = process.env.PUSHOVER_TOKEN;
  const user = process.env.PUSHOVER_USER;
  if (!token || !user) return;
  const form = new URLSearchParams({ token, user, title, message: text, priority: "1" });
  if (process.env.PUSHOVER_SOUND) form.set("sound", process.env.PUSHOVER_SOUND);
  await fetch("https://api.pushover.net/1/messages.json", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
    signal: timeout(),
  }).catch(() => {});
}

/** Envia o aviso de novo lead pelas vias configuradas. Nunca lança. */
export async function notifyLead(text: string, title = "Nova candidatura"): Promise<void> {
  try {
    await Promise.allSettled([telegram(text), pushover(text, title)]);
  } catch { /* o aviso nunca pode fazer cair o envio */ }
}
