import { ActivityCalendar } from '@/components/ActivityCalendar';
import { ForecastCard } from '@/components/ForecastCard';
import ShareableCard from '@/components/ShareableCard';
import TopMovers from '@/components/TopMovers';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { useAppModeStore } from '@/store/useAppModeStore';
import { MoneyDashboard } from '@/components/MoneyDashboard';
import { AppSwitcher } from '@/components/AppSwitcher';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import * as Sharing from 'expo-sharing';
import * as WebBrowser from 'expo-web-browser';
import {
  ArrowRight,
  ChevronDown,
  Eye,
  EyeOff,
  PieChart,
  Share2,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react-native';
import { getCompanyLogoUrl } from '@/services/logoService';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';

import { ThemedText } from '@/components/ThemedText';

import { SafeAreaView } from 'react-native-safe-area-context';
import ViewShot from 'react-native-view-shot';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { Dimensions } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const CHART_COLORS = [
  '#007AFF',
  '#5856D6',
  '#AF52DE',
  '#FF2D55',
  '#FF9500',
  '#FFCC00',
  '#34C759',
  '#5AC8FA',
  '#8E8E93',
  '#2C2C2E',
];

export function PortfolioScreen() {
  const router = useRouter();
  const transactions = usePortfolioStore((state) => state.transactions);
  const calculateSummary = usePortfolioStore((state) => state.calculateSummary);
  const fetchTickers = usePortfolioStore((state) => state.fetchTickers);
  const tickers = usePortfolioStore((state) => state.tickers);
  const getYearlyAnalysis = usePortfolioStore(
    (state) => state.getYearlyAnalysis,
  );
  const getMonthlyAnalysis = usePortfolioStore(
    (state) => state.getMonthlyAnalysis,
  );
  const isPrivacyMode = usePortfolioStore((state) => state.isPrivacyMode);
  const togglePrivacyMode = usePortfolioStore(
    (state) => state.togglePrivacyMode,
  );
  const getHoldingsData = usePortfolioStore((state) => state.getHoldingsData);
  const userName = usePortfolioStore((state) => state.userName);
  const showCurrencySymbol = usePortfolioStore(
    (state) => state.showCurrencySymbol,
  );
  const headerLogo = usePortfolioStore((state) => state.headerLogo);
  const headerLink = usePortfolioStore((state) => state.headerLink);
  const defaultIndex = usePortfolioStore((state) => state.defaultIndex);
  const setDefaultIndex = usePortfolioStore((state) => state.setDefaultIndex);
  const lastSyncedAt = usePortfolioStore((state) => state.lastSyncedAt);

  const theme = useColorScheme() ?? 'dark';
  const currColors = Colors[theme];
  const isDark = theme === 'dark';

  // Tracks the formatted "X min ago" string, refreshed every minute
  const [syncLabel, setSyncLabel] = useState<string | null>(null);
  const [isStale, setIsStale] = useState(false);

  const computeSyncLabel = (ts: number | null) => {
    if (!ts) return null;
    const diffMs = Date.now() - ts;
    const diffMin = Math.floor(diffMs / 60000);
    setIsStale(diffMin >= 30);
    if (diffMin < 1) return 'Just updated';
    if (diffMin === 1) return 'Updated 1 min ago';
    if (diffMin < 60) return `Updated ${diffMin} min ago`;
    const diffHr = Math.floor(diffMin / 60);
    return `Updated ${diffHr}h ago`;
  };

  useEffect(() => {
    setSyncLabel(computeSyncLabel(lastSyncedAt));
    const ticker = setInterval(
      () => setSyncLabel(computeSyncLabel(lastSyncedAt)),
      60000,
    );
    return () => clearInterval(ticker);
  }, [lastSyncedAt]);

  const viewShotRef = useRef<any>(null);
  const [isCapturing, setIsCapturing] = useState(false);

  const summary = useMemo(
    () => calculateSummary(),
    [transactions, calculateSummary, tickers],
  );
  const yearlyAnalysis = useMemo(
    () => getYearlyAnalysis(),
    [transactions, getYearlyAnalysis, tickers],
  );
  const monthlyAnalysis = useMemo(
    () => getMonthlyAnalysis(),
    [transactions, getMonthlyAnalysis, tickers],
  );

  const indices = useMemo(
    () => tickers.filter((t) => t['Asset Type'] === 'Index'),
    [tickers],
  );
  const selectedIndexData = useMemo(
    () => tickers.find((t) => t.Tickers === defaultIndex),
    [tickers, defaultIndex],
  );

  const index1YReturn = useMemo(() => {
    if (!selectedIndexData || !selectedIndexData['Today - 365']) return 0;
    const currentVal = selectedIndexData['Current Value'] as number;
    const prevVal = selectedIndexData['Today - 365'] as number;
    return ((currentVal - prevVal) / prevVal) * 100;
  }, [selectedIndexData]);

  const previewMonthlyAnalysis = useMemo(
    () => monthlyAnalysis.slice(0, 3),
    [monthlyAnalysis],
  );
  const previewYearlyAnalysis = useMemo(
    () => yearlyAnalysis.slice(0, 3),
    [yearlyAnalysis],
  );

  const holdings = useMemo(
    () => getHoldingsData(),
    [getHoldingsData, transactions, tickers],
  );

  useEffect(() => {
    fetchTickers();
    // Auto refresh every 5 minutes
    const interval = setInterval(fetchTickers, 300000);
    return () => clearInterval(interval);
  }, []);

  const [refreshing, setRefreshing] = React.useState(false);
  const [expandedYear, setExpandedYear] = React.useState<number | null>(null);
  const [trendTab, setTrendTab] = useState<'monthly' | 'yearly'>('monthly');
  const forecastYears = usePortfolioStore((state) => state.forecastYears);

  const toggleYear = (year: number) => {
    Haptics.selectionAsync();
    setExpandedYear(expandedYear === year ? null : year);
  };

  const onRefresh = React.useCallback(async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setRefreshing(true);
    await fetchTickers();
    setRefreshing(false);
  }, [fetchTickers]);

  const handleShare = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isPrivacyMode) {
      Alert.alert(
        'Privacy Mode Active',
        'Please disable privacy mode to share your portfolio performance.',
      );
      return;
    }

    try {
      setIsCapturing(true);
      // Give time for the hidden component to render
      setTimeout(async () => {
        if (viewShotRef.current) {
          const uri = await viewShotRef.current.capture();
          await Sharing.shareAsync(uri);
        }
        setIsCapturing(false);
      }, 100);
    } catch (error) {
      console.error('Sharing failed:', error);
      Alert.alert('Error', 'Failed to generate shareable card.');
      setIsCapturing(false);
    }
  };

  const shareData = useMemo(() => {
    const topWinners = [...holdings]
      .sort((a, b) => b.pnl - a.pnl)
      .slice(0, 5)
      .map((h) => ({
        symbol: h.symbol,
        profit: h.pnl,
      }));

    return {
      totalValue: summary.totalValue,
      profitAmount: summary.profitAmount,
      profitPercentage: summary.profitPercentage,
      dayChange: summary.dayChange,
      dayChangePercentage: summary.dayChangePercentage,
      xirr: summary.xirr,
      topWinners,
      userName: userName,
      holdingsCount: holdings.length,
    };
  }, [summary, holdings, userName]);

  const tickerMap = useMemo(() => {
    const map = new Map<string, (typeof tickers)[0]>();
    if (Array.isArray(tickers)) {
      tickers.forEach((t) => {
        if (!t) return;
        const sym = (t.Tickers || t.Symbol || (t as any).symbol || (t as any).ticker || '').toString().trim().toUpperCase();
        if (sym) {
          map.set(sym, t);
        }
      });
    }
    return map;
  }, [tickers]);

  const recentTransactions = useMemo(() => {
    if (!Array.isArray(transactions)) return [];
    return [...transactions]
      .filter((tx) => tx && tx.date)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 3);
  }, [transactions]);

  return (
    <View
      style={[styles.container, { backgroundColor: currColors.background }]}
    >
      <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { backgroundColor: currColors.background },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={currColors.text}
            />
          }
          showsVerticalScrollIndicator={false}
          bounces={true}
          showsHorizontalScrollIndicator={false}
        >
          <View style={styles.header}>
            {headerLogo && (
              <TouchableOpacity
                onPress={async () => {
                  if (headerLink) {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    await WebBrowser.openBrowserAsync(headerLink);
                  }
                }}
                activeOpacity={0.7}
                style={[
                  styles.logoContainer,
                  { backgroundColor: '#FFFFFF', borderRadius: 8, padding: 4 },
                ]} // Added background for visibility
              >
                <Image
                  source={{ uri: headerLogo }}
                  style={styles.logo}
                  resizeMode="contain"
                />
              </TouchableOpacity>
            )}

            <View
              style={[
                styles.heroCard,
                {
                  backgroundColor: currColors.card,
                  borderColor: currColors.border,
                },
              ]}
            >
              <View style={styles.heroHeaderRow}>
                <ThemedText
                  type="bold"
                  style={[
                    styles.heroLabel,
                    { color: currColors.textSecondary },
                  ]}
                >
                  HOLDINGS ({holdings.length})
                </ThemedText>
                <View style={styles.heroIcons}>
                  <TouchableOpacity
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      togglePrivacyMode();
                    }}
                    style={[
                      styles.iconButton,
                      { backgroundColor: currColors.cardSecondary },
                    ]}
                  >
                    {isPrivacyMode ? (
                      <EyeOff size={16} color={currColors.text} />
                    ) : (
                      <Eye size={16} color={currColors.text} />
                    )}
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push('/analytics');
                    }}
                    style={[
                      styles.iconButton,
                      { backgroundColor: currColors.cardSecondary },
                    ]}
                  >
                    <PieChart size={16} color={currColors.text} />
                  </TouchableOpacity>
                </View>
              </View>

              <ThemedText style={[styles.heroValue, { color: currColors.text }]}>
                {isPrivacyMode
                  ? '••••••'
                  : `${showCurrencySymbol ? '₹' : ''}${summary.totalValue.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`}
              </ThemedText>

              {/* Last Synced Indicator */}
              {syncLabel && (
                <TouchableOpacity
                  onPress={onRefresh}
                  activeOpacity={0.7}
                  style={styles.syncRow}
                >
                  <View
                    style={[
                      styles.syncDot,
                      { backgroundColor: isStale ? '#FF9500' : '#34C759' },
                    ]}
                  />
                  <ThemedText
                    type="medium"
                    style={[
                      styles.syncLabel,
                      { color: isStale ? '#FF9500' : currColors.textSecondary },
                    ]}
                  >
                    {syncLabel}
                  </ThemedText>
                </TouchableOpacity>
              )}

              <View
                style={[
                  styles.dashedDivider,
                  { borderColor: currColors.border },
                ]}
              />

              <View style={styles.heroRow}>
                <ThemedText
                  style={[
                    styles.heroRowLabel,
                    { color: currColors.textSecondary },
                  ]}
                >
                  1D returns
                </ThemedText>
                <ThemedText
                  style={[
                    styles.heroRowValue,
                    {
                      color: isPrivacyMode
                        ? currColors.text
                        : summary.dayChange >= 0
                          ? '#34C759'
                          : '#FF3B30',
                    },
                  ]}
                >
                  {isPrivacyMode
                    ? '••••••'
                    : `${summary.dayChange >= 0 ? '+' : '-'}${showCurrencySymbol ? '₹' : ''}${Math.abs(summary.dayChange).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} (${Math.abs(summary.dayChangePercentage).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%)`}
                </ThemedText>
              </View>

              <View style={styles.heroRow}>
                <ThemedText
                  style={[
                    styles.heroRowLabel,
                    { color: currColors.textSecondary },
                  ]}
                >
                  Total returns
                </ThemedText>
                <ThemedText
                  style={[
                    styles.heroRowValue,
                    {
                      color: isPrivacyMode
                        ? currColors.text
                        : summary.profitAmount >= 0
                          ? '#34C759'
                          : '#FF3B30',
                    },
                  ]}
                >
                  {isPrivacyMode
                    ? '••••••'
                    : `${summary.profitAmount >= 0 ? '+' : '-'}${showCurrencySymbol ? '₹' : ''}${Math.abs(summary.profitAmount).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} (${Math.abs(summary.profitPercentage).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%)`}
                </ThemedText>
              </View>

              <View style={styles.heroRow}>
                <ThemedText
                  style={[
                    styles.heroRowLabel,
                    { color: currColors.textSecondary },
                  ]}
                >
                  Realized returns
                </ThemedText>
                <ThemedText
                  style={[
                    styles.heroRowValue,
                    {
                      color: isPrivacyMode
                        ? currColors.text
                        : summary.realizedReturn >= 0
                          ? '#34C759'
                          : '#FF3B30',
                    },
                  ]}
                >
                  {isPrivacyMode
                    ? '••••••'
                    : `${summary.realizedReturn >= 0 ? '+' : '-'}${showCurrencySymbol ? '₹' : ''}${Math.abs(summary.realizedReturn).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`}
                </ThemedText>
              </View>

              <View style={styles.heroRow}>
                <ThemedText
                  style={[
                    styles.heroRowLabel,
                    { color: currColors.textSecondary },
                  ]}
                >
                  Unrealized returns
                </ThemedText>
                <ThemedText
                  style={[
                    styles.heroRowValue,
                    {
                      color: isPrivacyMode
                        ? currColors.text
                        : summary.unrealizedReturn >= 0
                          ? '#34C759'
                          : '#FF3B30',
                    },
                  ]}
                >
                  {isPrivacyMode
                    ? '••••••'
                    : `${summary.unrealizedReturn >= 0 ? '+' : '-'}${showCurrencySymbol ? '₹' : ''}${Math.abs(summary.unrealizedReturn).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`}
                </ThemedText>
              </View>

              <View style={styles.heroRow}>
                <ThemedText
                  style={[
                    styles.heroRowLabel,
                    { color: currColors.textSecondary },
                  ]}
                >
                  Invested
                </ThemedText>
                <ThemedText
                  style={[styles.heroRowValueWhite, { color: currColors.text }]}
                >
                  {isPrivacyMode
                    ? '••••••'
                    : `${showCurrencySymbol ? '₹' : ''}${summary.totalCost.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`}
                </ThemedText>
              </View>

              <View style={styles.heroRow}>
                <ThemedText
                  style={[
                    styles.heroRowLabel,
                    { color: currColors.textSecondary },
                  ]}
                >
                  XIRR
                </ThemedText>
                <ThemedText
                  style={[
                    styles.heroRowValueWhite,
                    {
                      color: isPrivacyMode
                        ? currColors.text
                        : summary.xirr < 0
                          ? '#FF3B30'
                          : currColors.text,
                    },
                  ]}
                >
                  {isPrivacyMode
                    ? '••••••'
                    : `${summary.xirr.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}%`}
                </ThemedText>
              </View>

              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push('/index-comparison');
                }}
                style={[styles.heroRow, { marginBottom: 0 }]}
              >
                <View>
                  <ThemedText
                    style={[
                      styles.comparisonText,
                      { color: currColors.textSecondary },
                    ]}
                  >
                    vs {selectedIndexData?.['Company Name'] || 'Index'}
                  </ThemedText>
                  <View
                    style={{
                      position: 'absolute',
                      bottom: -1,
                      left: 0,
                      right: 0,
                      height: 2,
                      borderBottomWidth: 2,
                      borderStyle: 'dotted',
                      borderColor: currColors.textSecondary,
                    }}
                  />
                </View>
                <ThemedText
                  style={[
                    styles.comparisonValue,
                    { color: currColors.textSecondary },
                  ]}
                >
                  {isPrivacyMode ? (
                    '••••••'
                  ) : (
                    <ThemedText>
                      PF XIRR{' '}
                      <ThemedText
                        style={{
                          color:
                            summary.xirr < 0
                              ? '#FF3B30'
                              : currColors.textSecondary,
                        }}
                      >
                        {summary.xirr.toFixed(2)}%
                      </ThemedText>{' '}
                      / Idx {index1YReturn.toFixed(2)}%
                    </ThemedText>
                  )}
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>

          <TopMovers />

          <ForecastCard
            years={forecastYears}
            summary={summary}
            yearlyAnalysis={yearlyAnalysis}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push('/forecast-details');
            }}
          />

          {/* ─── Recent Investments Card ─── */}
          <View style={[styles.section, { marginBottom: 16 }]}>
            <View
              style={[
                styles.accordionContainer,
                {
                  backgroundColor: currColors.card,
                  borderColor: currColors.border,
                },
              ]}
            >
              <View style={styles.headerWithAction}>
                <ThemedText
                  style={[
                    styles.innerSectionTitle,
                    { color: currColors.textSecondary },
                  ]}
                >
                  RECENT INVESTMENTS
                </ThemedText>
                <TouchableOpacity
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.push('/two');
                  }}
                  style={styles.viewMoreButton}
                  activeOpacity={0.7}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      { backgroundColor: currColors.cardSecondary },
                    ]}
                  >
                    <ArrowRight size={14} color={currColors.tint} />
                  </View>
                </TouchableOpacity>
              </View>

              {recentTransactions.length === 0 ? (
                <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                  <ThemedText
                    style={{
                      color: currColors.textSecondary,
                      textAlign: 'center',
                      fontFamily: 'Outfit_400Regular',
                      fontSize: 13,
                      lineHeight: 18,
                      paddingHorizontal: 12,
                    }}
                  >
                    No transactions yet.
                  </ThemedText>
                </View>
              ) : (
                recentTransactions.map((tx, index) => {
                  const symUpper = (tx.symbol || '').toString().trim().toUpperCase();
                  const ticker = tickerMap.get(symUpper);
                  const isBuy = tx.type === 'BUY';
                  const isLast = index === recentTransactions.length - 1;
                  const totalValue = (tx.quantity || 0) * (tx.price || 0);
                  const symbolLetter =
                    ticker?.['Company Name']?.[0]?.toUpperCase() ||
                    symUpper[0] ||
                    '?';
                  const displayName = ticker?.['Company Name'] || tx.symbol || 'Unknown';
                  const logoUri = ticker?.Logo || getCompanyLogoUrl(symUpper, displayName);

                  const getRelativeDateLabel = (dateStr: string) => {
                    const d = new Date(dateStr);
                    d.setHours(0, 0, 0, 0);
                    const today = new Date();
                    today.setHours(0, 0, 0, 0);
                    const yesterday = new Date();
                    yesterday.setDate(yesterday.getDate() - 1);
                    yesterday.setHours(0, 0, 0, 0);

                    if (d.getTime() === today.getTime()) {
                      return 'Today';
                    } else if (d.getTime() === yesterday.getTime()) {
                      return 'Yesterday';
                    } else {
                      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
                    }
                  };

                  const formattedDate = getRelativeDateLabel(tx.date);

                  return (
                    <TouchableOpacity
                      key={tx.id}
                      style={[
                        styles.recentTxItem,
                        {
                          borderBottomColor: currColors.border,
                          borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
                        },
                      ]}
                      activeOpacity={0.7}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        router.push(`/stock-details/${tx.symbol}`);
                      }}
                    >
                      {/* Logo / Initial with Buy/Sell Arrow Badge */}
                      <View style={styles.assetIconSmall}>
                        {logoUri ? (
                          <View
                            style={{
                              backgroundColor: '#FFFFFF',
                              borderRadius: 12,
                              padding: 2,
                              width: 40,
                              height: 40,
                              justifyContent: 'center',
                              alignItems: 'center',
                            }}
                          >
                            <Image
                              source={{ uri: logoUri }}
                              style={{ width: 36, height: 36, borderRadius: 10 }}
                              resizeMode="contain"
                            />
                          </View>
                        ) : (
                          <View
                            style={{
                              backgroundColor: currColors.cardSecondary,
                              borderRadius: 12,
                              width: 40,
                              height: 40,
                              justifyContent: 'center',
                              alignItems: 'center',
                            }}
                          >
                            <ThemedText
                              style={{
                                fontSize: 16,
                                fontFamily: 'Outfit_700Bold',
                                color: currColors.text,
                              }}
                            >
                              {symbolLetter}
                            </ThemedText>
                          </View>
                        )}
                        <View
                          style={[
                            styles.badgeContainerSmall,
                            { backgroundColor: isBuy ? '#34C759' : '#FF3B30' },
                          ]}
                        >
                          {isBuy ? (
                            <ArrowDownLeft
                              size={8}
                              color="#FFF"
                              strokeWidth={3}
                            />
                          ) : (
                            <ArrowUpRight
                              size={8}
                              color="#FFF"
                              strokeWidth={3}
                            />
                          )}
                        </View>
                      </View>

                      {/* Info Col */}
                      <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                        <ThemedText
                          style={{
                            fontSize: 14,
                            fontFamily: 'Outfit_600SemiBold',
                            color: currColors.text,
                          }}
                          numberOfLines={1}
                        >
                          {displayName}
                        </ThemedText>
                        <ThemedText
                          style={{
                            fontSize: 11,
                            fontFamily: 'Outfit_400Regular',
                            color: currColors.textSecondary,
                            marginTop: 2,
                          }}
                          numberOfLines={1}
                        >
                          {formattedDate} • Qty: {tx.quantity} {tx.broker ? `• ${tx.broker}` : ''}
                        </ThemedText>
                      </View>

                      {/* Right Col */}
                      <View style={{ alignItems: 'flex-end' }}>
                        <ThemedText
                          style={{
                            fontSize: 14,
                            fontFamily: 'Outfit_600SemiBold',
                            color: isBuy ? '#34C759' : '#FF3B30',
                          }}
                        >
                          {isPrivacyMode
                            ? '••••••'
                            : `${isBuy ? '+' : '-'}${showCurrencySymbol ? '₹' : ''}${totalValue.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`}
                        </ThemedText>
                        <ThemedText
                          style={{
                            fontSize: 10,
                            fontFamily: 'Outfit_700Bold',
                            color: isBuy ? '#34C759' : '#FF3B30',
                            letterSpacing: 0.5,
                            marginTop: 2,
                          }}
                        >
                          {isBuy ? 'BUY' : 'SELL'}
                        </ThemedText>
                      </View>
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </View>

          {/* ─── Activity Calendar ─── */}
          <ActivityCalendar transactions={transactions} />

          {/* ─── Merged Trend Analysis Section (Monthly / Yearly Switcher) ─── */}
          <View style={[styles.section, { marginBottom: 16 }]}>
            <View
              style={[
                styles.accordionContainer,
                {
                  backgroundColor: currColors.card,
                  borderColor: currColors.border,
                },
              ]}
            >
              {/* Header with Switcher & View-More Action */}
              <View style={styles.trendHeaderWithAction}>
                <View
                  style={[
                    styles.trendSwitcherContainer,
                    {
                      backgroundColor: currColors.cardSecondary,
                      borderColor: currColors.border,
                      borderWidth: StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => {
                      if (trendTab !== 'monthly') {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setTrendTab('monthly');
                      }
                    }}
                    style={[
                      styles.trendSwitcherTab,
                      trendTab === 'monthly' && [
                        styles.trendSwitcherTabActive,
                        {
                          backgroundColor: isDark ? currColors.card : '#FFFFFF',
                          borderColor: currColors.border,
                          borderWidth: StyleSheet.hairlineWidth,
                          shadowColor: '#000000',
                          shadowOpacity: isDark ? 0.35 : 0.08,
                          shadowRadius: 3,
                          shadowOffset: { width: 0, height: 1.5 },
                          elevation: 2,
                        },
                      ],
                    ]}
                  >
                    <ThemedText
                      style={[
                        styles.trendSwitcherText,
                        {
                          color: trendTab === 'monthly' ? currColors.text : currColors.textSecondary,
                          fontFamily: trendTab === 'monthly' ? 'Outfit_600SemiBold' : 'Outfit_500Medium',
                        },
                      ]}
                    >
                      Monthly Trend
                    </ThemedText>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={() => {
                      if (trendTab !== 'yearly') {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setTrendTab('yearly');
                      }
                    }}
                    style={[
                      styles.trendSwitcherTab,
                      trendTab === 'yearly' && [
                        styles.trendSwitcherTabActive,
                        {
                          backgroundColor: isDark ? currColors.card : '#FFFFFF',
                          borderColor: currColors.border,
                          borderWidth: StyleSheet.hairlineWidth,
                          shadowColor: '#000000',
                          shadowOpacity: isDark ? 0.35 : 0.08,
                          shadowRadius: 3,
                          shadowOffset: { width: 0, height: 1.5 },
                          elevation: 2,
                        },
                      ],
                    ]}
                  >
                    <ThemedText
                      style={[
                        styles.trendSwitcherText,
                        {
                          color: trendTab === 'yearly' ? currColors.text : currColors.textSecondary,
                          fontFamily: trendTab === 'yearly' ? 'Outfit_600SemiBold' : 'Outfit_500Medium',
                        },
                      ]}
                    >
                      Yearly Trend
                    </ThemedText>
                  </TouchableOpacity>
                </View>

                {((trendTab === 'monthly' && monthlyAnalysis.length > 3) ||
                  (trendTab === 'yearly' && yearlyAnalysis.length > 3)) && (
                  <TouchableOpacity
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push(trendTab === 'monthly' ? '/monthly-analysis' : '/yearly-analysis');
                    }}
                    style={styles.viewMoreButton}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <View
                      style={[
                        styles.iconCircle,
                        { backgroundColor: currColors.cardSecondary },
                      ]}
                    >
                      <ArrowRight size={14} color={currColors.tint} />
                    </View>
                  </TouchableOpacity>
                )}
              </View>

              {/* Tab Content: Monthly */}
              {trendTab === 'monthly' && (
                monthlyAnalysis.length > 0 ? (
                  previewMonthlyAnalysis.map((item, index) => (
                    <View
                      key={item.monthKey}
                      style={[
                        styles.monthlyItem,
                        {
                          backgroundColor: currColors.card,
                          borderBottomColor: currColors.border,
                        },
                        index === previewMonthlyAnalysis.length - 1 && {
                          borderBottomWidth: 0,
                        },
                      ]}
                    >
                      <View style={styles.headerLeft}>
                        <ThemedText
                          style={[styles.monthText, { color: currColors.text }]}
                        >
                          {item.month}
                        </ThemedText>
                        <ThemedText
                          style={[
                            styles.subText,
                            { color: currColors.textSecondary },
                          ]}
                        >
                          Invested:{' '}
                          {isPrivacyMode
                            ? '••••••'
                            : `${showCurrencySymbol ? '₹' : ''}${item.investment.toLocaleString(undefined, { maximumFractionDigits: 0, notation: 'compact', compactDisplay: 'short' })}`}
                        </ThemedText>
                      </View>
                      {item.percentageIncrease !== 0 && (
                        <View
                          style={[
                            styles.growthBadge,
                            {
                              backgroundColor:
                                item.percentageIncrease >= 0
                                  ? 'rgba(52, 199, 89, 0.12)'
                                  : 'rgba(255, 59, 48, 0.12)',
                            },
                          ]}
                        >
                          <TrendingUp
                            size={12}
                            color={
                              item.percentageIncrease >= 0 ? '#34C759' : '#FF3B30'
                            }
                            style={{
                              transform: [
                                {
                                  rotate:
                                    item.percentageIncrease >= 0
                                      ? '0deg'
                                      : '180deg',
                                },
                              ],
                            }}
                          />
                          <ThemedText
                            style={[
                              styles.growthText,
                              {
                                color:
                                  item.percentageIncrease >= 0
                                    ? '#34C759'
                                    : '#FF3B30',
                              },
                            ]}
                          >
                            {Math.abs(item.percentageIncrease).toFixed(2)}%
                          </ThemedText>
                        </View>
                      )}
                    </View>
                  ))
                ) : (
                  <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                    <ThemedText
                      style={[
                        styles.placeholderText,
                        { color: currColors.textSecondary },
                      ]}
                    >
                      Not enough data for monthly trend
                    </ThemedText>
                  </View>
                )
              )}

              {/* Tab Content: Yearly */}
              {trendTab === 'yearly' && (
                yearlyAnalysis.length > 0 ? (
                  previewYearlyAnalysis.map((item, index) => {
                    const isExpanded = expandedYear === item.year;
                    const isLast = index === previewYearlyAnalysis.length - 1 && !isExpanded;
                    return (
                      <View
                        key={item.year}
                        style={[
                          styles.accordionItem,
                          { borderBottomColor: currColors.border },
                          isLast && { borderBottomWidth: 0 },
                        ]}
                      >
                        <TouchableOpacity
                          style={[
                            styles.accordionHeader,
                            { backgroundColor: currColors.card },
                            isExpanded && {
                              backgroundColor: currColors.cardSecondary,
                            },
                          ]}
                          onPress={() => toggleYear(item.year)}
                          activeOpacity={0.7}
                        >
                          <View style={styles.headerLeft}>
                            <ThemedText
                              style={[
                                styles.yearText,
                                { color: currColors.text },
                              ]}
                            >
                              {item.year}
                            </ThemedText>
                            <ThemedText
                              style={[
                                styles.subText,
                                { color: currColors.textSecondary },
                              ]}
                            >
                              Avg. Inv:{' '}
                              {isPrivacyMode
                                ? '••••••'
                                : `${showCurrencySymbol ? '₹' : ''}${item.averageMonthlyInvestment.toLocaleString(undefined, { maximumFractionDigits: 0, notation: 'compact', compactDisplay: 'short' })}`}
                            </ThemedText>
                          </View>

                          <View style={styles.headerRight}>
                            {item.percentageIncrease !== 0 && (
                              <View
                                style={[
                                  styles.growthBadge,
                                  {
                                    backgroundColor:
                                      item.percentageIncrease >= 0
                                        ? 'rgba(76, 175, 80, 0.1)'
                                        : 'rgba(244, 67, 54, 0.1)',
                                  },
                                ]}
                              >
                                <TrendingUp
                                  size={12}
                                  color={
                                    item.percentageIncrease >= 0
                                      ? '#34C759'
                                      : '#FF3B30'
                                  }
                                  style={{
                                    transform: [
                                      {
                                        rotate:
                                          item.percentageIncrease >= 0
                                            ? '0deg'
                                            : '180deg',
                                      },
                                    ],
                                  }}
                                />
                                <ThemedText
                                  style={[
                                    styles.growthText,
                                    {
                                      color:
                                        item.percentageIncrease >= 0
                                          ? '#34C759'
                                          : '#FF3B30',
                                    },
                                  ]}
                                >
                                  {Math.abs(item.percentageIncrease).toFixed(2)}%
                                </ThemedText>
                              </View>
                            )}
                            <View
                              style={{
                                transform: [
                                  { rotate: isExpanded ? '180deg' : '0deg' },
                                ],
                                marginLeft: 8,
                              }}
                            >
                              <ChevronDown
                                size={20}
                                color={currColors.textSecondary}
                              />
                            </View>
                          </View>
                        </TouchableOpacity>

                        {isExpanded && (
                          <View
                            style={[
                              styles.accordionBody,
                              { backgroundColor: currColors.card },
                            ]}
                          >
                            <View
                              style={[
                                styles.separator,
                                { backgroundColor: currColors.border },
                              ]}
                            />
                            <View style={styles.assetsGrid}>
                              {item.assetDistribution.map((asset, i) => (
                                <View key={i} style={styles.assetItem}>
                                  <View
                                    style={{
                                      flexDirection: 'row',
                                      alignItems: 'center',
                                    }}
                                  >
                                    <View
                                      style={[
                                        styles.dot,
                                        {
                                          backgroundColor:
                                            CHART_COLORS[i % CHART_COLORS.length],
                                        },
                                      ]}
                                    />
                                    <ThemedText
                                      style={[
                                        styles.assetName,
                                        { color: currColors.textSecondary },
                                      ]}
                                      numberOfLines={1}
                                    >
                                      {asset.name}
                                    </ThemedText>
                                  </View>
                                  <ThemedText
                                    style={[
                                      styles.assetValue,
                                      { color: currColors.text },
                                    ]}
                                  >
                                    {isPrivacyMode
                                      ? '••••••'
                                      : `${showCurrencySymbol ? '₹' : ''}${asset.value.toLocaleString(undefined, { maximumFractionDigits: 0, notation: 'compact', compactDisplay: 'short' })}`}
                                  </ThemedText>
                                </View>
                              ))}
                            </View>
                          </View>
                        )}
                      </View>
                    );
                  })
                ) : (
                  <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                    <ThemedText
                      style={[
                        styles.placeholderText,
                        { color: currColors.textSecondary },
                      ]}
                    >
                      Not enough data for yearly trend
                    </ThemedText>
                  </View>
                )
              )}
            </View>
          </View>
        </ScrollView>

        {/* Hidden ViewShot component for capturing */}
        <View style={styles.hiddenCapture} pointerEvents="none">
          <ViewShot
            ref={viewShotRef}
            options={{ format: 'png', quality: 1.0, result: 'tmpfile' }}
          >
            <ShareableCard data={shareData} />
          </ViewShot>
        </View>
      </View>
    );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 110,
  },
  header: {
    marginTop: 0,
    marginBottom: 16,
    backgroundColor: 'transparent',
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 16,
  },
  logo: {
    width: '100%',
    height: 60,
  },
  heroCard: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  heroLabel: {
    color: '#8E8E93',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  heroIcons: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroValue: {
    fontSize: 24,
    fontWeight: '400',
    marginBottom: 16,
  },
  dashedDivider: {
    height: 1,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 1,
    marginBottom: 16,
  },
  heroRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  heroRowLabel: {
    color: '#8E8E93',
    fontSize: 14,
  },
  heroRowValue: {
    fontSize: 14,
    fontWeight: '400',
  },
  heroRowValueWhite: {
    fontSize: 14,
    fontWeight: '400',
  },
  comparisonText: {
    fontSize: 14,
    fontFamily: 'Outfit_400Regular',
  },
  comparisonValue: {
    fontSize: 14,
    fontWeight: '400',
  },

  section: {
    marginTop: 0,
    backgroundColor: 'transparent',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '400',
    marginBottom: 16,
  },
  chartPlaceholder: {
    height: 180,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  placeholderText: {
    color: '#444',
    fontSize: 14,
  },

  // Accordion Styles
  accordionContainer: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  innerSectionTitle: {
    color: '#8E8E93',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  dashboardRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'stretch',
  },
  headerWithAction: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
  },
  trendHeaderWithAction: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
  },
  trendSwitcherContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 3,
    borderRadius: 20,
    gap: 3,
  },
  trendSwitcherTab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  trendSwitcherTabActive: {},
  trendSwitcherText: {
    fontSize: 12,
    letterSpacing: 0.2,
  },
  viewMoreButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 2,
  },
  iconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  recentTxItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  assetIconSmall: {
    width: 42,
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  badgeContainerSmall: {
    position: 'absolute',
    bottom: -1,
    right: -1,
    width: 15,
    height: 15,
    borderRadius: 7.5,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFF',
  },
  accordionItem: {
    borderBottomWidth: 1,
  },
  accordionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
  },
  headerLeft: {
    justifyContent: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  yearText: {
    fontSize: 14,
    fontWeight: '400',
    marginBottom: 2,
  },
  subText: {
    color: '#8E8E93',
    fontSize: 11,
    fontFamily: 'Outfit_400Regular',
  },
  growthBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginRight: 4,
  },
  growthText: {
    fontSize: 10,
    fontWeight: '400',
    marginLeft: 4,
    fontFamily: 'Outfit_400Regular',
  },
  chevron: {
    // Chevron icon could be replaced with Lucide's ChevronDown
    // For now we do a simple rotation animation wrapper in JSX
  },
  accordionBody: {
    padding: 16,
    paddingTop: 0,
  },
  separator: {
    height: 1,
    marginBottom: 12,
  },
  assetsGrid: {
    gap: 12,
  },
  assetItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 8,
  },
  assetName: {
    color: '#CCC',
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
  },
  assetValue: {
    fontSize: 12,
    fontWeight: '400',
  },
  emptyCard: {
    height: 150,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  monthlyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  monthText: {
    fontSize: 14,
    fontWeight: '400',
    marginBottom: 2,
    fontFamily: 'Outfit_400Regular',
  },
  modalList: {
    paddingBottom: 40,
  },
  hiddenCapture: {
    position: 'absolute',
    left: -1000, // Off-screen
    top: 0,
    opacity: 0,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  bottomSheet: {
    padding: 24,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  sheetSubtitle: {
    fontSize: 14,
    marginBottom: 24,
    fontFamily: 'Outfit_400Regular',
  },
  optionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  optionText: {
    fontSize: 16,
    fontWeight: '500',
  },
  communityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 16,
    marginBottom: 24,
    borderWidth: 1,
    gap: 12,
  },
  communityText: {
    fontSize: 14,
    fontWeight: '600',
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 10,
    borderWidth: 1,
  },
  filterChipText: {
    color: '#8E8E93',
    fontSize: 13,
    fontWeight: '400',
    fontFamily: 'Outfit_400Regular',
  },
  doneButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  comparisonCard: {
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    marginTop: 10,
  },
  benchmarkChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 14,
    marginRight: 10,
    borderWidth: 1,
  },
  benchmarkChipText: {
    fontSize: 13,
    fontFamily: 'Outfit_400Regular',
  },
  chartTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  chartTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  deltaContainer: {
    marginBottom: 20,
    padding: 2,
  },
  deltaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginBottom: 10,
  },
  deltaText: {
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },
  deltaSummary: {
    fontSize: 15,
    fontWeight: '500',
    lineHeight: 22,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 14,
  },
  syncDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  syncLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
});

export default function AppHomeScreen() {
  const { activeMode } = useAppModeStore();
  const theme = useColorScheme() ?? 'dark';
  const currColors = Colors[theme];
  const isDark = theme === 'dark';

  const translateX = useSharedValue(activeMode === 'money' ? -SCREEN_WIDTH : 0);

  useEffect(() => {
    translateX.value = withTiming(activeMode === 'money' ? -SCREEN_WIDTH : 0, {
      duration: 250,
      easing: Easing.bezier(0.25, 1, 0.5, 1), // Snappy and smooth slide ease-out, zero bounce
    });
  }, [activeMode]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      flexDirection: 'row',
      width: SCREEN_WIDTH * 2,
      transform: [{ translateX: translateX.value }],
    };
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: currColors.background }} edges={['top', 'left', 'right']}>
      <AppSwitcher />
      <View style={{ flex: 1, overflow: 'hidden' }}>
        <Animated.View style={[animatedStyle, { flex: 1 }]}>
          <View style={{ width: SCREEN_WIDTH, flex: 1 }}>
            <PortfolioScreen />
          </View>
          <View style={{ width: SCREEN_WIDTH, flex: 1 }}>
            <MoneyDashboard />
          </View>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

