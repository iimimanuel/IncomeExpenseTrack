import { dayAfter, parseAmountToFils, today } from './finance';
/** Conservative English parser: always opens an editable review form, never saves. */
export function parseVoice(sentence: string, now = today()): Record<string, string> {
  const lower = sentence.toLowerCase();
  const type = /\b(received|earned|income|salary|got paid)\b/.test(lower) ? 'income' : 'expense';
  const amountMatch = sentence.match(/\b\d+(?:[,.]\d+)*\b/);
  const amount = amountMatch && parseAmountToFils(amountMatch[0]);
  const merchant = sentence.match(/\bat\s+(.+?)(?:\s+(?:today|yesterday)|$)/i)?.[1] ?? '';
  const description =
    sentence.match(/\b(?:on|for)\s+(.+?)(?:\s+at\s|\s+(?:today|yesterday)|$)/i)?.[1] ?? sentence;
  return {
    type,
    amount: amount ? String(amount / 1000) : '',
    description,
    merchant,
    date: /\byesterday\b/.test(lower) ? dayAfter(now, -1) : now,
  };
}
