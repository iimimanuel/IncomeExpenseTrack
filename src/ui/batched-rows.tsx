import React, { useState } from 'react';
import { Button } from './components';

export function BatchedRows<T>({
  items,
  children,
  pageSize = 20,
}: {
  items: readonly T[];
  children: (visible: readonly T[]) => React.ReactNode;
  pageSize?: number;
}) {
  const [limit, setLimit] = useState(pageSize);
  return (
    <>
      {children(items.slice(0, limit))}
      {limit < items.length && (
        <Button title="Load more" secondary onPress={() => setLimit((n) => n + pageSize)} />
      )}
    </>
  );
}
