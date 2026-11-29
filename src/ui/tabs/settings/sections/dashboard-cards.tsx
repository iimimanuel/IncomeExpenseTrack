import React, { useState } from 'react';
import { View } from 'react-native';
import type { DashboardSectionId } from '../../../../data/dashboard-layout';
import { Button, Card, Icon, Row, Wrap } from '../../../components';
import { safely, useApp } from '../../../context';

export function DashboardCards() {
  const {
    data: { settings },
    commit,
  } = useApp();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<DashboardSectionId | null>(null);

  const move = (id: DashboardSectionId, direction: -1 | 1) => {
    void safely(() =>
      commit((data) => {
        const homeOrder = [...data.settings.homeOrder];
        const from = homeOrder.indexOf(id);
        const to = from + direction;
        if (from < 0 || to < 0 || to >= homeOrder.length) return data;
        [homeOrder[from], homeOrder[to]] = [homeOrder[to], homeOrder[from]];
        return { ...data, settings: { ...data.settings, homeOrder } };
      }),
    );
  };

  const toggleVisibility = (id: DashboardSectionId) => {
    void safely(() =>
      commit((data) => {
        const hiddenCards = data.settings.hiddenCards.includes(id)
          ? data.settings.hiddenCards.filter((hidden) => hidden !== id)
          : [...data.settings.hiddenCards, id];
        return { ...data, settings: { ...data.settings, hiddenCards } };
      }),
    );
  };

  return (
    <Card>
      <Row
        title="Dashboard cards"
        accessibilityLabel="Dashboard cards"
        onPress={() => setOpen(!open)}
        expanded={open}
        divider={open}
        trailing={<Icon name={open ? 'chevron-up' : 'chevron-down'} size={16} />}
      />
      {open && (
        <View>
          {settings.homeOrder.map((id, index) => {
            const expanded = selected === id;
            const hidden = settings.hiddenCards.includes(id);
            return (
              <View key={id}>
                <Row
                  title={id}
                  detail={hidden ? 'Hidden' : undefined}
                  accessibilityLabel={`Arrange ${id}`}
                  expanded={expanded}
                  onPress={() => setSelected(expanded ? null : id)}
                  trailing={<Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={14} />}
                />
                {expanded && (
                  <View style={{ paddingVertical: 8 }}>
                    <Wrap>
                      <Button
                        title="Move up"
                        icon="arrow-up"
                        secondary
                        disabled={index === 0}
                        onPress={() => move(id, -1)}
                      />
                      <Button
                        title="Move down"
                        icon="arrow-down"
                        secondary
                        disabled={index === settings.homeOrder.length - 1}
                        onPress={() => move(id, 1)}
                      />
                      <Button
                        title={hidden ? 'Show' : 'Hide'}
                        secondary
                        onPress={() => toggleVisibility(id)}
                      />
                    </Wrap>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}
