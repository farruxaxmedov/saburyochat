export function tr(lang: string, en: string, ru: string): string {
  return lang === 'ru' ? ru : en;
}
