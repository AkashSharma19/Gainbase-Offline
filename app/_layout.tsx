import FontAwesome from '@expo/vector-icons/FontAwesome';
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from 'expo-router/react-navigation';
import {
  useFonts,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
} from '@expo-google-fonts/outfit';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';
import { enableFreeze } from 'react-native-screens';

enableFreeze(false);

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { registerBackgroundFetchAsync } from '../tasks/backgroundFetch';
import { OTAUpdateNotification } from '@/components/OTAUpdateNotification';

export {
  // Catch any errors thrown by the Layout component.
  ErrorBoundary,
} from 'expo-router';

export const unstable_settings = {
  // Ensure that reloading on `/add-money-transaction` keeps a back button present.
  anchor: '(tabs)',
};

// Prevent the splash screen from auto-hiding before asset loading is complete.
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
    ...FontAwesome.font,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
  });

  // Expo Router uses Error Boundaries to catch errors in the navigation tree.
  useEffect(() => {
    if (error) throw error;
  }, [error]);

  useEffect(() => {
    if (loaded) {
      SplashScreen.hideAsync();
      if (Platform.OS !== 'web') {
        registerBackgroundFetchAsync();
      }
    }
  }, [loaded]);

  if (!loaded) {
    return null;
  }

  return <RootLayoutNav />;
}

function RootLayoutNav() {
  const colorScheme = useColorScheme() ?? 'dark';
  const currColors = Colors[colorScheme];

  const theme = {
    ...(colorScheme === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(colorScheme === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      background: currColors.background,
      card: currColors.card,
    },
  };

  const backgroundColor = currColors.background;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor }}>
      <ThemeProvider value={theme}>
        <StatusBar style={colorScheme === 'light' ? 'dark' : 'light'} />
        <Stack
          screenOptions={{
            contentStyle: { backgroundColor },
            headerStyle: { backgroundColor },
            headerTintColor: currColors.text,
            headerTitleStyle: {
              fontFamily: 'Outfit_600SemiBold',
              fontSize: 17,
            },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="settings"
            options={{ animation: 'slide_from_right', headerShown: false }}
          />
          <Stack.Screen
            name="ai-settings"
            options={{ animation: 'slide_from_right', headerShown: false }}
          />
          <Stack.Screen
            name="add-account"
            options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', headerShown: false }}
          />
          <Stack.Screen
            name="reorder-accounts"
            options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', headerShown: false }}
          />
          <Stack.Screen
            name="account-details/[id]"
            options={{ animation: 'slide_from_right', headerShown: false }}
          />
          <Stack.Screen
            name="add-money-transaction"
            options={{ animation: 'slide_from_right', headerShown: false }}
          />
          <Stack.Screen
            name="all-money-transactions"
            options={{ animation: 'slide_from_right', headerShown: false }}
          />
          <Stack.Screen
            name="loan-details/[id]"
            options={{ animation: 'slide_from_right', headerShown: false, gestureEnabled: true }}
          />
          <Stack.Screen
            name="prepay-loan/[id]"
            options={{ animation: 'slide_from_right', headerShown: false }}
          />
          <Stack.Screen
            name="add-loan"
            options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', headerShown: false }}
          />
          <Stack.Screen
            name="add-subscription"
            options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', headerShown: false }}
          />
          <Stack.Screen
            name="subscription-details/[id]"
            options={{ animation: 'slide_from_right', headerShown: false, gestureEnabled: true }}
          />
          <Stack.Screen
            name="add-budget"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="budget-details/[id]"
            options={{ animation: 'slide_from_right', headerShown: false }}
          />
          <Stack.Screen
            name="money-analytics"
            options={{ animation: 'slide_from_right', headerShown: false }}
          />
          <Stack.Screen
            name="manage-categories"
            options={{ animation: 'slide_from_right', headerShown: false }}
          />
          <Stack.Screen
            name="ai-chat"
            options={{ animation: 'slide_from_right', headerShown: false }}
          />
        </Stack>
        <OTAUpdateNotification />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
