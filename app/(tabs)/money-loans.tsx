import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Circle, Line } from 'react-native-svg';
import {
  Plus,
  Landmark,
  Home,
  Car,
  User,
  GraduationCap,
  Info,
} from 'lucide-react-native';

import { ThemedText } from '@/components/ThemedText';
import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useMoneyStore } from '@/store/useMoneyStore';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { Loan, Subscription } from '@/types/money';
import { Category3DIcon } from '@/components/Category3DIcon';
import { LOAN_3D_ICON_MAP } from '@/constants/Category3DIcons';
import { getTicketCardPath } from '@/constants/folderTheme';
import { getEffectiveLoanOutstanding } from '@/lib/finance';



const TYPE_CONFIG = {
  home: { label: 'Home Loan', emoji: '🏠', icon: Home, color: '#007AFF' },
  car: { label: 'Car Loan', emoji: '🚗', icon: Car, color: '#34C759' },
  personal: { label: 'Personal Loan', emoji: '💰', icon: User, color: '#FF9500' },
  education: { label: 'Education Loan', emoji: '🎓', icon: GraduationCap, color: '#AF52DE' },
  other: { label: 'Other Loan', emoji: '🏦', icon: Landmark, color: '#8E8E93' },
};

function getRemainingEMIsCount(loan: Loan, emiPayments: any[] = []): number {
  const outstanding = getEffectiveLoanOutstanding(loan, emiPayments);
  if (!outstanding || outstanding <= 0) return 0;
  if (!loan.emiAmount || loan.emiAmount <= 0) return 0;
  return Math.ceil(outstanding / loan.emiAmount);
}

function CircularProgress3DIcon({
  name,
  icon,
  progress = 0,
  color,
  size = 46,
  iconSize = 28,
}: {
  name: string;
  icon?: string;
  progress: number;
  color: string;
  size?: number;
  iconSize?: number;
}) {
  const strokeWidth = 2.5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedProgress = Math.max(0.03, Math.min(1, progress));
  const strokeDashoffset = circumference - clampedProgress * circumference;

  return (
    <View style={{ width: size, height: size, justifyContent: 'center', alignItems: 'center' }}>
      <Svg
        width={size}
        height={size}
        style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}
      >
        {/* Background Track */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color + '22'}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Progress Arc */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <Category3DIcon name={name} icon={icon} size={iconSize} />
    </View>
  );
}

type ObligationTab = 'loans' | 'subscriptions';

export default function LoansScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const colorScheme = useColorScheme() ?? 'dark';
  const isDark = colorScheme === 'dark';
  const currColors = Colors[colorScheme];
  const [activeTab, setActiveTab] = useState<ObligationTab>('loans');
  const [cardWidth, setCardWidth] = useState<number>(Dimensions.get('window').width - 32);

  const { loans, getMonthlyEMIBurden, subscriptions, getMonthlySubscriptionBurden, accounts, emiPayments = [] } = useMoneyStore();
  const isPrivacyMode = usePortfolioStore((state) => state.isPrivacyMode);
  const showCurrencySymbol = usePortfolioStore((state) => state.showCurrencySymbol);

  const monthlyEMI = getMonthlyEMIBurden();
  const monthlySubBurden = getMonthlySubscriptionBurden();

  const activeLoans = useMemo(() => loans.filter((l) => l.isActive), [loans]);
  const completedLoans = useMemo(() => loans.filter((l) => !l.isActive), [loans]);
  const activeSubscriptions = useMemo(() => subscriptions.filter((s) => s.isActive), [subscriptions]);
  const completedSubscriptions = useMemo(() => subscriptions.filter((s) => !s.isActive), [subscriptions]);

  const totalOutstanding = useMemo(() => {
    return activeLoans.reduce((acc, l) => acc + getEffectiveLoanOutstanding(l, emiPayments), 0);
  }, [activeLoans, emiPayments]);

  const totalPrincipal = useMemo(() => {
    return activeLoans.reduce((acc, l) => acc + (l.principalAmount || 0), 0);
  }, [activeLoans]);

  const totalSubscriptionAmount = useMemo(() => {
    return activeSubscriptions.reduce((acc, s) => acc + (s.amount || 0), 0);
  }, [activeSubscriptions]);

  const overallDebtProgress = useMemo(() => {
    if (totalPrincipal <= 0) return 0;
    const paid = Math.max(0, totalPrincipal - totalOutstanding);
    return Math.min(1, paid / totalPrincipal);
  }, [totalPrincipal, totalOutstanding]);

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

  const handleHaptic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleAdd = () => {
    handleHaptic();
    if (activeTab === 'loans') {
      router.push('/add-loan');
    } else {
      router.push('/add-subscription');
    }
  };

  const isLoansView = activeTab === 'loans';

  const renderTicketHeroCard = () => {
    const h = 132;
    const notchY = 82;
    const notchR = 9;
    const path = getTicketCardPath(cardWidth, h, notchY, notchR, 22);

    const isLoans = isLoansView;
    const title = isLoans ? 'MONTHLY EMI' : 'MONTHLY SUBSCRIPTIONS';
    const mainAmount = isLoans ? monthlyEMI : monthlySubBurden;
    const stubLabel = isLoans ? 'Outstanding' : 'Total';
    const stubValue = isLoans
      ? formatAmount(totalOutstanding)
      : formatAmount(totalSubscriptionAmount);

    return (
      <View
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && Math.abs(w - cardWidth) > 1) {
            setCardWidth(w);
          }
        }}
        style={{
          marginHorizontal: 16,
          marginBottom: 16,
          marginTop: 4,
          height: h,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: isDark ? 0.04 : 0.08,
          shadowRadius: 6,
          elevation: 2,
        }}
      >
        {/* SVG Ticket Shape Background */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Svg width={cardWidth} height={h}>
            <Path
              d={path}
              fill={currColors.card}
              stroke={currColors.border}
              strokeWidth={1}
            />
            {/* Perforated dashed divider line */}
            <Line
              x1={notchR + 6}
              y1={notchY}
              x2={cardWidth - notchR - 6}
              y2={notchY}
              stroke={currColors.border}
              strokeWidth={1.2}
              strokeDasharray="5, 4"
            />
          </Svg>
        </View>

        {/* Top Ticket Section */}
        <View
          style={{
            height: notchY,
            paddingHorizontal: 20,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flex: 1 }}>
            <ThemedText
              style={{
                fontSize: 10,
                fontFamily: 'Outfit_700Bold',
                letterSpacing: 0.8,
                color: currColors.textSecondary,
                textTransform: 'uppercase',
                marginBottom: 2,
              }}
              numberOfLines={1}
            >
              {title}
            </ThemedText>
            <ThemedText
              style={{
                fontSize: 24,
                fontFamily: 'Outfit_400Regular',
                color: currColors.text,
              }}
              numberOfLines={1}
            >
              {formatAmount(mainAmount)}
            </ThemedText>
          </View>
        </View>

        {/* Bottom Ticket Stub */}
        <View
          style={{
            height: h - notchY,
            paddingHorizontal: 20,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <ThemedText
            style={{
              fontSize: 14,
              fontFamily: 'Outfit_400Regular',
              color: currColors.textSecondary,
            }}
          >
            {stubLabel}
          </ThemedText>
          <ThemedText
            style={{
              fontSize: 14,
              fontWeight: '400',
              fontFamily: 'Outfit_400Regular',
              color: currColors.text,
            }}
          >
            {stubValue}
          </ThemedText>
        </View>
      </View>
    );
  };

  const renderLoanCard = (item: Loan, index: number, totalCount: number) => {
    const effectiveOutstanding = getEffectiveLoanOutstanding(item, emiPayments);
    const paidAmount = Math.max(0, item.principalAmount - effectiveOutstanding);
    const loanProgress = item.principalAmount > 0 ? Math.min(1, paidAmount / item.principalAmount) : 0;
    const linkedAccount = item.linkedAccountId ? accounts.find((a) => a.id === item.linkedAccountId) : null;
    const accountSuffix = linkedAccount?.name ? ` · ${linkedAccount.name}` : '';

    const isFirst = index === 0;
    const isLast = index === totalCount - 1;

    return (
      <TouchableOpacity
        key={item.id}
        style={[
          styles.cardRow,
          {
            backgroundColor: currColors.card,
            borderTopLeftRadius: isFirst ? 16 : 0,
            borderTopRightRadius: isFirst ? 16 : 0,
            borderBottomLeftRadius: isLast ? 16 : 0,
            borderBottomRightRadius: isLast ? 16 : 0,
            borderCurve: 'continuous',
            borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
            borderBottomColor: currColors.border,
          },
        ]}
        activeOpacity={0.78}
        onPress={() => {
          handleHaptic();
          router.push(`/loan-details/${item.id}`);
        }}
      >
        <View style={styles.cardLeftContent}>
          <ThemedText style={[styles.cardTitle, { color: currColors.text }]} numberOfLines={1}>
            {item.name}
          </ThemedText>
          <ThemedText style={[styles.cardSubtitle, { color: currColors.textSecondary }]} numberOfLines={1}>
            {formatAmount(item.emiAmount)}/mo{accountSuffix}
          </ThemedText>
        </View>

        <View style={styles.cardRightIcon}>
          <CircularProgress3DIcon
            name={item.icon || LOAN_3D_ICON_MAP[item.type] || 'loan'}
            progress={loanProgress}
            color={currColors.tintMoney}
            size={48}
            iconSize={28}
          />
        </View>
      </TouchableOpacity>
    );
  };

  const renderSubscriptionCard = (item: Subscription, index: number, totalCount: number) => {
    const isFirst = index === 0;
    const isLast = index === totalCount - 1;

    const cycleShort = item.billingCycle === 'yearly' ? 'yr' : item.billingCycle === 'quarterly' ? 'qtr' : item.billingCycle === 'weekly' ? 'wk' : 'mo';
    const linkedAccount = item.linkedAccountId ? accounts.find((a) => a.id === item.linkedAccountId) : null;
    const accountSuffix = linkedAccount?.name ? ` · ${linkedAccount.name}` : '';

    return (
      <TouchableOpacity
        key={item.id}
        style={[
          styles.cardRow,
          {
            backgroundColor: currColors.card,
            borderTopLeftRadius: isFirst ? 16 : 0,
            borderTopRightRadius: isFirst ? 16 : 0,
            borderBottomLeftRadius: isLast ? 16 : 0,
            borderBottomRightRadius: isLast ? 16 : 0,
            borderCurve: 'continuous',
            borderBottomWidth: isLast ? 0 : StyleSheet.hairlineWidth,
            borderBottomColor: currColors.border,
          },
        ]}
        activeOpacity={0.78}
        onPress={() => {
          handleHaptic();
          router.push(`/subscription-details/${item.id}`);
        }}
      >
        <View style={styles.cardLeftContent}>
          <ThemedText style={[styles.cardTitle, { color: currColors.text }]} numberOfLines={1}>
            {item.name}
          </ThemedText>
          <ThemedText style={[styles.cardSubtitle, { color: currColors.textSecondary }]} numberOfLines={1}>
            {formatAmount(item.amount)}/{cycleShort}{accountSuffix}
          </ThemedText>
        </View>

        <View style={styles.cardRightIcon}>
          <Category3DIcon
            name={item.category || item.name}
            icon={item.logo}
            size={36}
          />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { backgroundColor: currColors.background }]}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <ThemedText type="semiBold" style={[styles.headerTitle, { color: currColors.text }]}>
              {isLoansView ? 'Loans' : 'Subscriptions'}
            </ThemedText>
          <View
            style={{
              paddingHorizontal: 8,
              paddingVertical: 2.5,
              borderRadius: 12,
              backgroundColor: isDark ? currColors.cardSecondary : '#E5E7EB',
            }}
          >
            <ThemedText
              style={{
                fontSize: 11,
                fontFamily: 'Outfit_600SemiBold',
                color: currColors.textSecondary,
              }}
            >
              {isLoansView ? activeLoans.length : activeSubscriptions.length}
            </ThemedText>
          </View>
        </View>
      </View>

      {/* Tab Switcher */}
      <View
        style={[
          styles.toggleBar,
          {
            backgroundColor: isDark ? currColors.card : '#F2F2F7',
            borderWidth: 1,
            borderColor: currColors.border,
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.toggleOption,
            isLoansView && {
              backgroundColor: isDark ? currColors.cardSecondary : '#FFFFFF',
              shadowColor: '#000000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: isDark ? 0.2 : 0.08,
              shadowRadius: 2,
              elevation: 2,
            },
          ]}
          onPress={() => {
            handleHaptic();
            setActiveTab('loans');
          }}
          activeOpacity={0.8}
        >
          <ThemedText
            style={[
              styles.toggleText,
              {
                color: isLoansView ? currColors.text : currColors.textSecondary,
                fontFamily: isLoansView ? 'Outfit_700Bold' : 'Outfit_600SemiBold',
              },
            ]}
          >
            Loans
          </ThemedText>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.toggleOption,
            !isLoansView && {
              backgroundColor: isDark ? currColors.cardSecondary : '#FFFFFF',
              shadowColor: '#000000',
              shadowOffset: { width: 0, height: 1 },
              shadowOpacity: isDark ? 0.2 : 0.08,
              shadowRadius: 2,
              elevation: 2,
            },
          ]}
          onPress={() => {
            handleHaptic();
            setActiveTab('subscriptions');
          }}
          activeOpacity={0.8}
        >
          <ThemedText
            style={[
              styles.toggleText,
              {
                color: !isLoansView ? currColors.text : currColors.textSecondary,
                fontFamily: !isLoansView ? 'Outfit_700Bold' : 'Outfit_600SemiBold',
              },
            ]}
          >
            Subscriptions
          </ThemedText>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} bounces={false}>
        {renderTicketHeroCard()}

        {isLoansView ? (
          <>
            {activeLoans.length === 0 ? (
              <View style={styles.emptyCard}>
                <Info size={44} color={currColors.textSecondary} style={{ marginBottom: 12, opacity: 0.8 }} />
                <ThemedText style={{ color: currColors.textSecondary, textAlign: 'center', fontFamily: 'Outfit_400Regular', lineHeight: 22, paddingHorizontal: 16 }}>
                  No active loans. Tap + to add one.
                </ThemedText>
              </View>
            ) : (
              <View
                style={styles.cardListContainer}
                onLayout={(e) => {
                  const w = e.nativeEvent.layout.width;
                  if (w > 0) setCardWidth(w);
                }}
              >
                <View style={[styles.cardsGroup, { backgroundColor: currColors.card, borderColor: currColors.border }]}>
                  {activeLoans.map((item, index) => renderLoanCard(item, index, activeLoans.length))}
                </View>
              </View>
            )}

            {/* Completed Loans */}
            {completedLoans.length > 0 ? (
              <View style={{ marginTop: 24 }}>
                <View style={[styles.sectionHeader, { marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  <ThemedText style={[styles.sectionTitle, { color: currColors.textSecondary }]}>
                    COMPLETED
                  </ThemedText>
                  <View
                    style={{
                      paddingHorizontal: 7,
                      paddingVertical: 1.5,
                      borderRadius: 10,
                      backgroundColor: isDark ? currColors.cardSecondary : '#E2E8F0',
                    }}
                  >
                    <ThemedText
                      style={{
                        fontSize: 10,
                        fontFamily: 'Outfit_700Bold',
                        color: currColors.textSecondary,
                      }}
                    >
                      {completedLoans.length}
                    </ThemedText>
                  </View>
                </View>
                <View style={styles.cardListContainer}>
                  <View style={[styles.cardsGroup, { backgroundColor: currColors.card, borderColor: currColors.border }]}>
                    {completedLoans.map((item, index) => renderLoanCard(item, index, completedLoans.length))}
                  </View>
                </View>
              </View>
            ) : null}
          </>
        ) : (
          <>
            {activeSubscriptions.length === 0 ? (
              <View style={styles.emptyCard}>
                <Info size={44} color={currColors.textSecondary} style={{ marginBottom: 12, opacity: 0.8 }} />
                <ThemedText style={{ color: currColors.textSecondary, textAlign: 'center', fontFamily: 'Outfit_400Regular', lineHeight: 22, paddingHorizontal: 16 }}>
                  No subscriptions yet. Tap + to add one.
                </ThemedText>
              </View>
            ) : (
              <View
                style={styles.cardListContainer}
                onLayout={(e) => {
                  const w = e.nativeEvent.layout.width;
                  if (w > 0) setCardWidth(w);
                }}
              >
                <View style={[styles.cardsGroup, { backgroundColor: currColors.card, borderColor: currColors.border }]}>
                  {activeSubscriptions.map((item, index) => renderSubscriptionCard(item, index, activeSubscriptions.length))}
                </View>
              </View>
            )}

            {/* Completed / Cancelled Subscriptions */}
            {completedSubscriptions.length > 0 ? (
              <View style={{ marginTop: 24 }}>
                <View style={[styles.sectionHeader, { marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                  <ThemedText style={[styles.sectionTitle, { color: currColors.textSecondary }]}>
                    PAST
                  </ThemedText>
                  <View
                    style={{
                      paddingHorizontal: 7,
                      paddingVertical: 1.5,
                      borderRadius: 10,
                      backgroundColor: isDark ? currColors.cardSecondary : '#E2E8F0',
                    }}
                  >
                    <ThemedText
                      style={{
                        fontSize: 10,
                        fontFamily: 'Outfit_700Bold',
                        color: currColors.textSecondary,
                      }}
                    >
                      {completedSubscriptions.length}
                    </ThemedText>
                  </View>
                </View>
                <View style={styles.cardListContainer}>
                  <View style={[styles.cardsGroup, { backgroundColor: currColors.card, borderColor: currColors.border }]}>
                    {completedSubscriptions.map((item, index) => renderSubscriptionCard(item, index, completedSubscriptions.length))}
                  </View>
                </View>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>

        {/* Floating Add Button above Nav Bar Dock */}
        <TouchableOpacity
          style={[
            styles.floatingAddBtn,
            {
              bottom: Math.max(insets.bottom, 12) + 74,
              backgroundColor: currColors.tintMoney,
              shadowColor: '#000000',
            },
          ]}
          onPress={handleAdd}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.82}
        >
          <Plus size={24} color={isDark ? '#003328' : '#FFFFFF'} strokeWidth={2.6} />
        </TouchableOpacity>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: -0.5,
  },
  floatingAddBtn: {
    position: 'absolute',
    right: 20,
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 100,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 6,
  },
  toggleBar: {
    flexDirection: 'row',
    marginHorizontal: 16,
    borderRadius: 24,
    padding: 4,
    marginBottom: 16,
  },
  toggleOption: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 20,
  },
  toggleText: {
    fontSize: 13,
  },
  scrollContent: {
    paddingBottom: 160,
  },
  burdenCard: {
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 18,
    marginTop: 4,
    marginBottom: 20,
  },
  burdenRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  burdenInfo: {
    marginLeft: 14,
  },
  burdenTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  burdenValue: {
    fontSize: 24,
    fontWeight: '400',
    fontFamily: 'Outfit_400Regular',
  },
  dashedDivider: {
    height: 1,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 1,
    marginVertical: 16,
  },
  burdenFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerLabel: {
    fontSize: 14,
    fontFamily: 'Outfit_400Regular',
  },
  footerValue: {
    fontSize: 14,
    fontWeight: '400',
    fontFamily: 'Outfit_400Regular',
  },
  sectionHeader: {
    marginHorizontal: 16,
    marginBottom: 2,
  },
  sectionMainTitle: {
    fontSize: 18,
    fontFamily: 'Outfit_700Bold',
    letterSpacing: -0.3,
  },
  sectionTitle: {
    fontSize: 11,
    fontFamily: 'Outfit_700Bold',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  emptyCard: {
    paddingVertical: 48,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardListContainer: {
    marginHorizontal: 16,
  },
  cardsGroup: {
    borderRadius: 16,
    borderCurve: 'continuous',
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 5,
    elevation: 2,
  },
  cardRow: {
    paddingVertical: 18,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardLeftContent: {
    flex: 1,
    paddingRight: 14,
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: 'Outfit_600SemiBold',
    letterSpacing: -0.2,
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    fontFamily: 'Outfit_400Regular',
  },
  cardRightIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressContainer: {
    marginTop: 10,
    paddingTop: 6,
  },
  progressBarBG: {
    height: 5,
    borderRadius: 2.5,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 2.5,
  },
  progressMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  progressMetaText: {
    fontSize: 11,
    fontFamily: 'Outfit_500Medium',
  },
  iconRoundBox: {
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
