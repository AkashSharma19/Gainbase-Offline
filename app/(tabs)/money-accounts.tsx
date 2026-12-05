import React, { useEffect, useMemo, useState } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import Animated, {
  Easing,
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import {
  Plus,
  Landmark,
  CreditCard,
  Wallet,
  Activity,
  PiggyBank,
  ArrowDownLeft,
  ArrowUpRight,
} from 'lucide-react-native';

import { ThemedText } from '@/components/ThemedText';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useMoneyStore } from '@/store/useMoneyStore';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { Account, AccountType } from '@/types/money';
import { BankLogo } from '@/components/BankLogo';
import { Category3DIcon } from '@/components/Category3DIcon';
import { CATEGORY_3D_ICONS_LIST } from '@/constants/Category3DIcons';

const TYPE_CONFIG: Record<AccountType, { label: string; color: string; icon: any }> = {
  savings: { label: 'Bank', color: '#007AFF', icon: Landmark },
  credit_card: { label: 'Cards', color: '#FF9500', icon: CreditCard },
  wallet: { label: 'Wallets', color: '#00C9A7', icon: Wallet },
  investment: { label: 'Investments', color: '#AF52DE', icon: Activity },
  emergency_fund: { label: 'Emergency', color: '#FF2D55', icon: PiggyBank },
  receivable: { label: 'Receivable', color: '#34C759', icon: ArrowDownLeft },
  payable: { label: 'Payable', color: '#FF3B30', icon: ArrowUpRight },
};

export default function MoneyAccountsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colorScheme = useColorScheme() ?? 'dark';
  const isDark = colorScheme === 'dark';
  const currColors = Colors[colorScheme];

  const [selectedType] = useState<AccountType | null>(null);

  const { accounts, accountTypesOrder, moneyTransactions } = useMoneyStore();
  const isPrivacyMode = usePortfolioStore((state) => state.isPrivacyMode);
  const showCurrencySymbol = usePortfolioStore((state) => state.showCurrencySymbol);
  const transactions = usePortfolioStore((state) => state.transactions);
  const tickers = usePortfolioStore((state) => state.tickers);
  const getAllocationData = usePortfolioStore((state) => state.getAllocationData);

  const brokerAllocations = useMemo(
    () => getAllocationData('Broker'),
    [transactions, tickers, getAllocationData]
  );

  const effectiveTypesOrder = useMemo(() => {
    const allKeys: AccountType[] = [
      'savings',
      'credit_card',
      'wallet',
      'investment',
      'emergency_fund',
      'receivable',
      'payable',
    ];
    const base =
      accountTypesOrder && accountTypesOrder.length > 0 ? accountTypesOrder : allKeys;
    const missing = allKeys.filter((k) => !base.includes(k));
    return [...base, ...missing];
  }, [accountTypesOrder]);

  const activeAccounts = useMemo(
    () => accounts.filter((a) => !a.isArchived),
    [accounts]
  );

  const getAccountValue = (acc: Account) => {
    const isInvestment = acc.type === 'investment' && acc.linkedBroker;
    const brokerAlloc = isInvestment
      ? brokerAllocations.find(
          (b) => b.name.toLowerCase().trim() === acc.linkedBroker!.toLowerCase().trim()
        )
      : null;
    return isInvestment && brokerAlloc ? brokerAlloc.value : acc.balance;
  };

  const groupedSections = useMemo(() => {
    return effectiveTypesOrder
      .map((type) => {
        const list = activeAccounts.filter((a) => a.type === type);
        if (list.length === 0) return null;
        const config = TYPE_CONFIG[type] || TYPE_CONFIG.savings;
        const total = list.reduce((sum, acc) => {
          if (acc.includeInAssets === false) return sum;
          return sum + getAccountValue(acc);
        }, 0);
        return { type, label: config.label, color: config.color, icon: config.icon, total, list };
      })
      .filter(Boolean) as Array<{
      type: AccountType;
      label: string;
      color: string;
      icon: any;
      total: number;
      list: Account[];
    }>;
  }, [effectiveTypesOrder, activeAccounts, brokerAllocations]);

  const visibleSections = useMemo(() => {
    if (selectedType) {
      return groupedSections.filter((s) => s.type === selectedType);
    }
    return groupedSections;
  }, [groupedSections, selectedType]);

  const summary = useMemo(() => {
    let totalAssets = 0;
    let totalLiabilities = 0;

    activeAccounts.forEach((acc) => {
      if (acc.includeInAssets !== false) {
        const balance = getAccountValue(acc);
        if (acc.type === 'credit_card' || acc.type === 'payable') {
          if (balance < 0) totalLiabilities += Math.abs(balance);
          else totalAssets += balance;
        } else {
          if (balance >= 0) totalAssets += balance;
          else totalLiabilities += Math.abs(balance);
        }
      }
    });

    return {
      totalAssets,
      totalLiabilities,
      netWorth: totalAssets - totalLiabilities,
    };
  }, [activeAccounts, brokerAllocations]);

  // Compute 6-month Net Worth trend by walking backward from current netWorth
  const netWorthChartData = useMemo(() => {
    const now = new Date();
    const months: Array<{ year: number; month: number; label: string; netFlow: number }> = [];

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({
        year: d.getFullYear(),
        month: d.getMonth(),
        label: d.toLocaleDateString('en-US', { month: 'short' }),
        netFlow: 0,
      });
    }

    moneyTransactions.forEach((tx) => {
      const d = new Date(tx.date);
      const y = d.getFullYear();
      const m = d.getMonth();
      const bucket = months.find((b) => b.year === y && b.month === m);
      if (bucket) {
        if (tx.type === 'income') bucket.netFlow += tx.amount;
        else if (tx.type === 'expense') bucket.netFlow -= tx.amount;
      }
    });

    const values: number[] = new Array(months.length).fill(0);
    values[months.length - 1] = summary.netWorth;
    for (let i = months.length - 2; i >= 0; i--) {
      values[i] = values[i + 1] - months[i + 1].netFlow;
    }

    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const range = maxVal - minVal;
    const shift = minVal < 0 ? Math.abs(minVal) + (range > 0 ? range * 0.15 : 100) : 0;

    return months.map((m, idx) => ({
      value: isPrivacyMode ? 1 : Math.max(0, values[idx] + shift),
      label: m.label,
    }));
  }, [moneyTransactions, summary.netWorth, isPrivacyMode]);

  const formatAmount = (val: number) => {
    if (isPrivacyMode) return '••••••';
    const formatted = Math.abs(val).toLocaleString('en-IN', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
    const prefix = val < 0 ? '-' : '';
    const symbol = showCurrencySymbol ? '₹' : '';
    return `${prefix}${symbol}${formatted}`;
  };

  const formatCompactAmount = (val: number) => {
    if (isPrivacyMode) return '••••••';
    const abs = Math.abs(val);
    const prefix = val < 0 ? '-' : '';
    const symbol = showCurrencySymbol ? '₹' : '';
    if (abs >= 10000000) {
      const cr = (abs / 10000000).toFixed(2).replace(/\.00$/, '');
      return `${prefix}${symbol}${cr} Cr`;
    }
    if (abs >= 100000) {
      const l = (abs / 100000).toFixed(2).replace(/\.00$/, '');
      return `${prefix}${symbol}${l} L`;
    }
    return formatAmount(val);
  };

  const handleHaptic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const chartW = Dimensions.get('window').width - 32;
  const revealWidth = useSharedValue(0);
  const scrollY = useSharedValue(0);
  const fabScale = useSharedValue(1);

  useEffect(() => {
    revealWidth.value = 0;
    revealWidth.value = withTiming(chartW, {
      duration: 420,
      easing: Easing.out(Easing.cubic),
    });
  }, [chartW, revealWidth]);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const chartRevealStyle = useAnimatedStyle(() => ({
    width: revealWidth.value,
    overflow: 'hidden',
  }));

  const headerDividerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [4, 20], [0, 1], Extrapolation.CLAMP),
  }));

  const fabAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: fabScale.value }],
  }));

  const renderAccountIcon = (item: Account) => {
    if (item.logo) {
      return <BankLogo logo={item.logo} size={26} />;
    }
    if (item.type === 'wallet') {
      const walletIcon =
        item.icon && item.icon.toLowerCase() !== 'wallet' ? item.icon : 'wallet';
      return <Category3DIcon name={walletIcon} icon={walletIcon} size={34} />;
    }
    if (item.type === 'receivable' || item.type === 'payable') {
      const peerIcon =
        item.icon || (item.type === 'receivable' ? 'receivable' : 'payable');
      return <Category3DIcon name={peerIcon} icon={peerIcon} size={34} />;
    }
    if (item.icon && CATEGORY_3D_ICONS_LIST.find((i) => i.id === item.icon)) {
      return <Category3DIcon name={item.icon} icon={item.icon} size={34} />;
    }
    if (item.type === 'credit_card') {
      return <Category3DIcon name="credit_card" icon="credit_card" size={34} />;
    }
    if (item.type === 'investment') {
      return <Category3DIcon name="investments" icon="investments" size={34} />;
    }
    return <Category3DIcon name="banknote" icon="banknote" size={34} />;
  };

  return (
    <View style={[styles.container, { backgroundColor: currColors.background }]}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        {/* Minimal Centered Header */}
        <View style={styles.header}>
          <ThemedText style={[styles.headerTitle, { color: currColors.text }]}>
            Accounts
          </ThemedText>
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: StyleSheet.hairlineWidth,
                backgroundColor: currColors.border,
              },
              headerDividerStyle,
            ]}
          />
        </View>

        <Animated.ScrollView
          onScroll={scrollHandler}
          scrollEventThrottle={16}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={true}
        >
          {/* Net Worth Line Graph Card */}
          <View
            style={[
              styles.graphCard,
              {
                backgroundColor: currColors.card,
                borderColor: currColors.border,
                borderWidth: isDark ? 0 : StyleSheet.hairlineWidth,
              },
            ]}
          >
            <View style={styles.graphCardHeader}>
              <ThemedText
                style={[styles.netWorthValue, { color: currColors.text, flex: 1, marginRight: 12 }]}
                numberOfLines={1}
              >
                {formatAmount(summary.netWorth)}
              </ThemedText>

              <View style={styles.ratioLegendCol}>
                <View style={styles.legendItem}>
                  <ThemedText style={[styles.legendText, { color: '#34C759' }]}>
                    {isPrivacyMode ? '••••••' : `+${formatCompactAmount(summary.totalAssets)}`}
                  </ThemedText>
                  <View style={[styles.legendDot, { backgroundColor: '#34C759' }]} />
                </View>
                <View style={styles.legendItem}>
                  <ThemedText style={[styles.legendText, { color: '#FF3B30' }]}>
                    {isPrivacyMode ? '••••••' : `-${formatCompactAmount(summary.totalLiabilities)}`}
                  </ThemedText>
                  <View style={[styles.legendDot, { backgroundColor: '#FF3B30' }]} />
                </View>
              </View>
            </View>

            <View style={styles.chartWrapper}>
              {(() => {
                const chartW = Dimensions.get('window').width - 32;
                const chartH = 92;
                const padTop = 10;
                const padBottom = 8;
                const usableH = chartH - padTop - padBottom;
                const vals = netWorthChartData.map((d) => d.value);
                const minV = Math.min(...vals);
                const maxV = Math.max(...vals);
                const span = maxV - minV;

                const pts = vals.map((v, i) => {
                  const x = vals.length > 1 ? (i / (vals.length - 1)) * chartW : chartW / 2;
                  const norm = span > 0 ? (v - minV) / span : 0.5;
                  const y = padTop + usableH * (1 - norm);
                  return { x, y };
                });

                // Smooth cubic bezier path
                let linePath = '';
                if (pts.length > 0) {
                  linePath = `M ${pts[0].x} ${pts[0].y}`;
                  for (let i = 0; i < pts.length - 1; i++) {
                    const p0 = pts[i];
                    const p1 = pts[i + 1];
                    const cx = (p0.x + p1.x) / 2;
                    linePath += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
                  }
                }
                const areaPath =
                  pts.length > 0
                    ? `${linePath} L ${pts[pts.length - 1].x} ${chartH} L ${pts[0].x} ${chartH} Z`
                    : '';
                const lineColor =
                  summary.netWorth < 0 ? '#FF3B30' : currColors.tintMoney;

                return (
                  <>
                    <Animated.View style={chartRevealStyle}>
                      <Svg width={chartW} height={chartH}>
                        <Defs>
                          <SvgLinearGradient id="nwAreaGrad" x1="0" y1="0" x2="0" y2="1">
                            <Stop offset="0" stopColor={lineColor} stopOpacity="0.24" />
                            <Stop offset="1" stopColor={lineColor} stopOpacity="0.01" />
                          </SvgLinearGradient>
                        </Defs>
                        {areaPath ? <Path d={areaPath} fill="url(#nwAreaGrad)" /> : null}
                        {linePath ? (
                          <Path
                            d={linePath}
                            fill="none"
                            stroke={lineColor}
                            strokeWidth={2.5}
                            strokeLinecap="round"
                          />
                        ) : null}
                      </Svg>
                    </Animated.View>
                    <View style={styles.chartLabelsRow}>
                      {netWorthChartData.map((d, idx) => (
                        <ThemedText
                          key={`${d.label}-${idx}`}
                          style={[
                            styles.chartMonthLabel,
                            { color: currColors.textSecondary },
                          ]}
                        >
                          {d.label}
                        </ThemedText>
                      ))}
                    </View>
                  </>
                );
              })()}
            </View>
          </View>

          {/* Flat Sections Separated by Dotted Leader Headers */}
          {visibleSections.length === 0 ? (
            <View style={styles.emptyBox}>
              <ThemedText
                style={{
                  color: currColors.textSecondary,
                  fontSize: 14,
                  fontFamily: 'Outfit_400Regular',
                  textAlign: 'center',
                }}
              >
                No accounts yet. Tap + to add one.
              </ThemedText>
            </View>
          ) : (
            <View style={styles.sectionsList}>
              {visibleSections.map((section, secIdx) => {
                const isLastSection = secIdx === visibleSections.length - 1;
                return (
                  <View key={section.type} style={styles.sectionWrapper}>
                    <View style={styles.sectionHeaderRow}>
                      <ThemedText style={[styles.sectionTitle, { color: currColors.textSecondary }]}>
                        {section.label}
                      </ThemedText>
                      <View
                        style={[
                          styles.headerLine,
                          { backgroundColor: currColors.border },
                        ]}
                      />
                      <ThemedText
                        style={[
                          styles.sectionTotal,
                          { color: section.total < 0 ? '#FF3B30' : currColors.text },
                        ]}
                      >
                        {formatAmount(section.total)}
                      </ThemedText>
                    </View>

                    {section.list.map((item) => {
                      const isInvestment = item.type === 'investment' && item.linkedBroker;
                      const brokerAlloc = isInvestment
                        ? brokerAllocations.find(
                            (b) =>
                              b.name.toLowerCase().trim() ===
                              item.linkedBroker!.toLowerCase().trim()
                          )
                        : null;
                      const currentVal =
                        isInvestment && brokerAlloc ? brokerAlloc.value : item.balance;
                      const cleanNum = item.accountNumber
                        ? item.accountNumber.replace(/[^0-9]/g, '')
                        : '';
                      const last4 = cleanNum.length >= 4 ? cleanNum.slice(-4) : cleanNum;

                      return (
                        <TouchableOpacity
                          key={item.id}
                          activeOpacity={0.7}
                          onPress={() => {
                            handleHaptic();
                            router.push(`/account-details/${item.id}`);
                          }}
                          style={[
                            styles.flatRow,
                            item.includeInAssets === false && { opacity: 0.55 },
                          ]}
                        >
                          <View style={styles.rowLeft}>
                            <View style={styles.iconBox}>{renderAccountIcon(item)}</View>
                            <View style={{ flex: 1 }}>
                              <ThemedText
                                style={[styles.accountName, { color: currColors.text }]}
                                numberOfLines={1}
                              >
                                {item.name}
                              </ThemedText>
                              {last4 ? (
                                <ThemedText
                                  style={[styles.accountMeta, { color: currColors.textSecondary }]}
                                  numberOfLines={1}
                                >
                                  •••• {last4}
                                </ThemedText>
                              ) : null}
                            </View>
                          </View>

                          <View style={{ alignItems: 'flex-end' }}>
                            <ThemedText
                              style={[
                                styles.accountBalance,
                                { color: currentVal < 0 ? '#FF3B30' : currColors.text },
                              ]}
                              numberOfLines={1}
                            >
                              {formatAmount(currentVal)}
                            </ThemedText>
                            {isInvestment && brokerAlloc ? (
                              <ThemedText
                                style={{
                                  fontSize: 11,
                                  fontFamily: 'Outfit_600SemiBold',
                                  color: brokerAlloc.pnl >= 0 ? '#34C759' : '#FF3B30',
                                  marginTop: 1,
                                }}
                              >
                                {isPrivacyMode
                                  ? '••••'
                                  : `${brokerAlloc.pnl >= 0 ? '+' : ''}${brokerAlloc.pnlPercentage.toFixed(1)}%`}
                              </ThemedText>
                            ) : null}
                          </View>
                        </TouchableOpacity>
                      );
                    })}

                  </View>
                );
              })}
            </View>
          )}
        </Animated.ScrollView>

        {/* Floating Add Button */}
        <Animated.View
          style={[
            styles.fab,
            {
              bottom: Math.max(insets.bottom, 12) + 74,
              backgroundColor: isDark ? currColors.tintMoney : '#00876E',
            },
            fabAnimatedStyle,
          ]}
        >
          <TouchableOpacity
            style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }}
            onPressIn={() => {
              fabScale.value = withTiming(0.94, { duration: 100, easing: Easing.out(Easing.quad) });
            }}
            onPressOut={() => {
              fabScale.value = withTiming(1, { duration: 140, easing: Easing.out(Easing.quad) });
            }}
            onPress={() => {
              handleHaptic();
              router.push('/add-account');
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.85}
          >
            <Plus size={24} color={isDark ? '#003328' : '#FFFFFF'} strokeWidth={2.6} />
          </TouchableOpacity>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: -0.4,
  },
  scrollContent: {
    paddingBottom: 160,
  },
  graphCard: {
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 24,
    borderRadius: 20,
    borderCurve: 'continuous',
    paddingTop: 18,
    paddingBottom: 10,
    overflow: 'hidden',
  },
  graphCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    marginBottom: 8,
  },
  chartWrapper: {
    marginTop: 6,
  },
  chartLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 6,
    paddingBottom: 4,
  },
  chartMonthLabel: {
    fontSize: 11,
    fontFamily: 'Outfit_400Regular',
  },
  netWorthValue: {
    fontSize: 28,
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: -0.5,
  },
  ratioLegendCol: {
    alignItems: 'flex-end',
    gap: 3,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.5,
  },
  legendText: {
    fontSize: 12.5,
    fontFamily: 'Outfit_500Medium',
  },
  pillsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 15,
    paddingVertical: 7,
    borderRadius: 18,
  },
  sectionsList: {
    paddingHorizontal: 20,
  },
  sectionWrapper: {
    marginBottom: 20,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    marginTop: 4,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 13,
    fontFamily: 'Outfit_600SemiBold',
  },
  headerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  sectionTotal: {
    fontSize: 13,
    fontFamily: 'Outfit_600SemiBold',
  },
  flatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  iconBox: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  accountName: {
    fontSize: 15,
    fontFamily: 'Outfit_600SemiBold',
  },
  accountMeta: {
    fontSize: 12,
    fontFamily: 'Outfit_400Regular',
    marginTop: 1,
  },
  accountBalance: {
    fontSize: 15.5,
    fontFamily: 'Outfit_600SemiBold',
  },
  sectionDivider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
  },
  emptyBox: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
});
