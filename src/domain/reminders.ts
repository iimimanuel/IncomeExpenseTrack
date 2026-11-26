import type { Tables } from './models';
import { circleTotals, dayAfter, loanTotals, nextOccurrence, occurrence, today } from './finance';
export function reminderPlan(t: Tables, now = new Date()) {
  const entries: { id: string; title: string; date: Date; amount: number }[] = [];
  const add = (
    id: string,
    title: string,
    due: string,
    days: number | null | undefined,
    time: number | null | undefined,
    amount: number,
  ) => {
    if (days == null) return;
    const dateOnly = dayAfter(due, -days);
    const [y, m, d] = dateOnly.split('-').map(Number);
    const minutes = time ?? 540;
    const date = new Date(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
    if (date > now) entries.push({ id, title, date, amount });
  };
  const from = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  for (const r of t.recurring_expenses.filter((r) => r.active !== 0)) {
    let date = nextOccurrence(r.anchor_date, r.frequency, from);
    for (let i = 0; i < 12; i++) {
      add(
        `recurring:${r.id}:${date}`,
        r.description,
        date,
        r.reminder_days,
        r.due_time,
        r.amount_fils,
      );
      date = nextOccurrence(r.anchor_date, r.frequency, dayAfter(date, 1));
    }
  }
  for (const l of t.loans) {
    const amount = loanTotals(l, t.transactions).remaining;
    if (l.due_date && amount > 0) {
      add(`loan:${l.id}:early`, l.person, l.due_date, l.reminder_days, l.due_time, amount);
      if (l.reminder_days != null && l.reminder_days > 0)
        add(`loan:${l.id}:due`, l.person, l.due_date, 0, l.due_time, amount);
    }
  }
  for (const c of t.circles) {
    const summary = circleTotals(c, t.transactions);
    if (summary.nextRound)
      add(
        `circle:${c.id}`,
        c.name,
        occurrence(c.start_date, c.frequency, summary.nextRound - 1),
        c.reminder_days,
        c.due_time,
        c.contribution_fils - summary.partial,
      );
  }
  return entries.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, 60);
}
