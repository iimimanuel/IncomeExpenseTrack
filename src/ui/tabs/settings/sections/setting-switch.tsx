import React from 'react';
import { Switch } from 'react-native';
import { Row, usePalette } from '../../../components';

export function SettingSwitch({
  title,
  detail,
  value,
  onValueChange,
  divider,
}: {
  title: string;
  detail?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  divider?: boolean;
}) {
  const p = usePalette();
  return (
    <Row
      title={title}
      detail={detail}
      divider={divider}
      trailing={
        <Switch
          accessibilityLabel={title}
          value={value}
          onValueChange={onValueChange}
          trackColor={{ false: p.line, true: p.accent }}
        />
      }
    />
  );
}
