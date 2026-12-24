/**
 * What must not appear in text other students can read. A filter catches the usual forms, not every
 * way of writing them: the screen warns the author and the team can hide a post.
 */
const DIGIT = "[\\d٠-٩]";
const MONTH = "janvier|février|fevrier|mars|avril|mai|juin|juillet|août|aout|septembre|octobre|novembre|décembre|decembre|january|february|march|april|may|june|july|august|september|october|november|december|جانفي|فيفري|مارس|أفريل|ماي|جوان|جويلية|أوت|سبتمبر|أكتوبر|نوفمبر|ديسمبر|يناير|فبراير|أبريل|مايو|يونيو|يوليو|أغسطس";

const PATTERNS = [
  // Phone, passport and other long numbers, e-mails, links, social handles.
  new RegExp(`\\+?${DIGIT}[\\d٠-٩\\s().-]{7,}${DIGIT}`),
  /[^\s@]+@[^\s@]+\.[^\s@]+/,
  /https?:\/\/|www\.|wa\.me|t\.me/i,
  /(^|\s)@[\w.]{3,}|\b(instagram|insta|snapchat|snap|telegram|facebook|tiktok)\s*[:=]/i,
  // Dates and times of arrival.
  new RegExp(`${DIGIT}{1,2}[/.-]${DIGIT}{1,2}[/.-]${DIGIT}{2,4}`),
  new RegExp(`(?<![\\p{L}\\p{N}])${DIGIT}{1,2}(er|st|nd|rd|th)?\\s+(${MONTH})(?!\\p{L})`, "iu"),
  // Flights.
  /\b[A-Z]{2}\s?\d{3,4}\b/,
  /\b(vol|flight)\s*(n[°o.]?\s*)?[A-Z]{0,3}\s?\d{2,4}\b/i,
  // Where someone sleeps or lives.
  new RegExp(`(?<![\\p{L}\\p{N}])(chambre|bloc|bâtiment|batiment|appartement|apt|room|building|flat|rue|street|غرفة|جناح|عمارة|شارع)\\s*(n[°o.]?\\s*)?${DIGIT}`, "iu"),
];

export const leaks = (text: string) => PATTERNS.some((p) => p.test(text));
