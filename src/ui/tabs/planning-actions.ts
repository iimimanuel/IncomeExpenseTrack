import { confirm, useApp } from '../context';
import type { Tables } from '../../domain/models';

export function useRemovePlanningItem() {
  const { change } = useApp();
  return (key: keyof Tables, id: number, linked?: 'loan_id' | 'circle_id') =>
    confirm(
      'Delete item?',
      linked
        ? 'This also deletes the associated entries and changes account balances.'
        : 'This item will be removed.',
      () =>
        change((tables) => ({
          ...tables,
          [key]: tables[key].filter((row) => row.id !== id),
          transactions: linked
            ? tables.transactions.filter((row) => row[linked] !== id)
            : tables.transactions,
        })),
    );
}
