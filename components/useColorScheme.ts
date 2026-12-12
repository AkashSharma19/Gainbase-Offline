import { useMoneyStore } from '@/store/useMoneyStore';
import { useColorScheme as useDeviceColorScheme } from 'react-native';

export function useColorScheme(): 'light' | 'dark' {
  const deviceColorScheme = useDeviceColorScheme();
  const themePreference = useMoneyStore((state) => state.theme);

  if (themePreference === 'system') {
    return deviceColorScheme === 'dark' ? 'dark' : 'light';
  }
  return themePreference === 'dark' ? 'dark' : 'light';
}

