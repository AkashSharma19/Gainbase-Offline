import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { MoneyDashboard } from '@/components/MoneyDashboard';

export default function AppHomeScreen() {
  const theme = useColorScheme() ?? 'dark';
  const currColors = Colors[theme];

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: currColors.background }}
      edges={['top', 'left', 'right']}
    >
      <MoneyDashboard />
    </SafeAreaView>
  );
}
