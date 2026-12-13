/** Builds the wa.me deep link that opens a chat with the bot, prefilled with `LINK <code>`. */
export function buildWhatsAppLinkUrl(botNumber: string, code: string): string | null {
  if (!botNumber) return null;
  return `https://wa.me/${botNumber}?text=${encodeURIComponent(`LINK ${code}`)}`;
}

export function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
