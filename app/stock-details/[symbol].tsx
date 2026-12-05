import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { format } from 'date-fns';
import { formatIndianNumber } from '@/lib/finance';
import { MASTER_STOCKS_LIST, inferSector } from '@/constants/NSE_COMPANIES';
import { getCompanyLogoUrl } from '@/services/logoService';
import { normalizeTickerKey } from '@/services/TwelveDataService';
import * as Haptics from 'expo-haptics';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { BackButton } from '@/components/BackButton';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { ArrowDownLeft, ArrowRightLeft, ArrowUpRight } from 'lucide-react-native';
import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { LineChart } from 'react-native-gifted-charts';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const SCREEN_WIDTH = Dimensions.get('window').width;

interface NewsItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  sourceUrl?: string; // URL of the publisher
  imageUrl?: string;
}

export default function StockDetailsScreen() {
  const { symbol, name, exchange, country } = useLocalSearchParams<{
    symbol: string;
    name?: string;
    exchange?: string;
    country?: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const getHoldingsData = usePortfolioStore((state) => state.getHoldingsData);
  const transactions = usePortfolioStore((state) => state.transactions);
  const tickers = usePortfolioStore((state) => state.tickers);
  const isPrivacyMode = usePortfolioStore((state) => state.isPrivacyMode);
  const showCurrencySymbol = usePortfolioStore(
    (state) => state.showCurrencySymbol,
  );
  const calculateSummary = usePortfolioStore((state) => state.calculateSummary);
  const fetchSingleTicker = usePortfolioStore((state) => state.fetchSingleTicker);


  const colorScheme = useColorScheme() ?? 'dark';
  const currColors = Colors[colorScheme];
  const isDark = colorScheme === 'dark';

  const [news, setNews] = React.useState<NewsItem[]>([]);
  const [loadingNews, setLoadingNews] = React.useState(true);
  const [isHydrating, setIsHydrating] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);

  React.useEffect(() => {
    if (symbol) {
      setIsHydrating(true);
      fetchSingleTicker(symbol).finally(() => {
        setIsHydrating(false);
      });
    }
  }, [symbol, fetchSingleTicker]);

  const handleRefresh = React.useCallback(async () => {
    if (!symbol) return;
    setRefreshing(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await fetchSingleTicker(symbol, true);
    } finally {
      setRefreshing(false);
    }
  }, [symbol, fetchSingleTicker]);

  const holding = useMemo(() => {
    const cleanSym = (symbol || '').trim().toUpperCase();
    const baseSym = normalizeTickerKey(cleanSym);
    const holdings = getHoldingsData();
    const foundHolding = holdings.find((h) => {
      const hClean = (h.symbol || '').trim().toUpperCase();
      return hClean === cleanSym || (baseSym && normalizeTickerKey(hClean) === baseSym);
    });
    if (foundHolding) return foundHolding;

    // 1. Look up from store tickers
    const ticker = tickers.find((t) => {
      const tClean = (t.Tickers || '').trim().toUpperCase();
      return tClean === cleanSym || (baseSym && normalizeTickerKey(tClean) === baseSym);
    });
    if (ticker) {
      const currentVal = ticker['Current Value'] || 0;
      const yClose = ticker['Yesterday Close'] || currentVal;
      const change = currentVal - yClose;
      const changePct = yClose !== 0 ? (change / yClose) * 100 : 0;

      return {
        symbol: ticker.Tickers,
        companyName: ticker['Company Name'] || ticker.Tickers,
        quantity: 0,
        avgPrice: 0,
        currentPrice: currentVal,
        investedValue: 0,
        currentValue: 0,
        pnl: 0,
        pnlPercentage: 0,
        contributionPercentage: 0,
        assetType: ticker['Asset Type'] || 'Equity',
        sector: ticker.Sector || ticker['Sector'] || inferSector(ticker['Company Name'] || '', ticker.Tickers),
        broker: 'N/A',
        dayChange: change,
        dayChangePercentage: changePct,
        high52: ticker.High52,
        low52: ticker.Low52,
        logo: ticker.Logo || getCompanyLogoUrl(ticker.Tickers, ticker['Company Name']),
        marketCap: ticker['Market Cap'],
        PE: ticker.PE,
      };
    }

    // 2. Synchronous fallback to 2,578+ master stock list (avoids "Not Found" flash while loading)
    const master = MASTER_STOCKS_LIST.find(
      (m) => m.symbol.trim().toUpperCase() === cleanSym,
    );
    if (master) {
      const resolvedSector = master.sector || inferSector(master.name, master.symbol);
      return {
        symbol: master.symbol,
        companyName: master.name,
        quantity: 0,
        avgPrice: 0,
        currentPrice: 0,
        investedValue: 0,
        currentValue: 0,
        pnl: 0,
        pnlPercentage: 0,
        contributionPercentage: 0,
        assetType: 'Equity',
        sector: resolvedSector,
        broker: 'N/A',
        dayChange: 0,
        dayChangePercentage: 0,
        high52: undefined,
        low52: undefined,
        logo: getCompanyLogoUrl(master.symbol, master.name),
        marketCap: undefined,
        PE: undefined,
      };
    }

    // 3. Fallback to navigation parameters from Twelve Data search
    if (name) {
      return {
        symbol: cleanSym,
        companyName: name,
        quantity: 0,
        avgPrice: 0,
        currentPrice: 0,
        investedValue: 0,
        currentValue: 0,
        pnl: 0,
        pnlPercentage: 0,
        contributionPercentage: 0,
        assetType: 'Equity',
        sector: inferSector(name, cleanSym),
        broker: exchange || country || 'Global',
        dayChange: 0,
        dayChangePercentage: 0,
        high52: undefined,
        low52: undefined,
        logo: getCompanyLogoUrl(cleanSym, name),
        marketCap: undefined,
        PE: undefined,
      };
    }

    return null;
  }, [getHoldingsData, symbol, transactions, tickers, name, exchange, country]);

  React.useEffect(() => {
    const fetchNews = async () => {
      if (!holding) return;
      try {
        setLoadingNews(true);
        const query = encodeURIComponent(
          `${holding.companyName} stock news India`,
        );
        const rssUrl = `https://news.google.com/rss/search?q=${query}&hl=en-IN&gl=IN&ceid=IN:en`;
        const response = await fetch(rssUrl);
        const text = await response.text();

        const items = text.match(/<item>[\s\S]*?<\/item>/g) || [];
        const parsedNews = items
          .map((item) => ({
            title: item.match(/<title>(.*?)<\/title>/)?.[1] || '',
            link: item.match(/<link>(.*?)<\/link>/)?.[1] || '',
            pubDate: item.match(/<pubDate>(.*?)<\/pubDate>/)?.[1] || '',
            source: item.match(/<source.*?>(.*?)<\/source>/)?.[1] || '',
            sourceUrl: item.match(/<source[^>]*url="(.*?)"[^>]*>/)?.[1] || '',
          }))
          .filter((item) => item.title && item.link)
          .map((item) => {
            // Clean title - remove source from the end (usually " - Source")
            const cleanTitle =
              item.title.split(' - ').slice(0, -1).join(' - ') || item.title;

            // Try to get domain for favicon
            let imageUrl = '';
            try {
              // Use sourceUrl if available (actual publisher), otherwise fallback to link (usually google news redirect)
              const targetUrl = item.sourceUrl || item.link;
              const url = new URL(targetUrl);
              imageUrl = `https://www.google.com/s2/favicons?domain=${url.hostname}&sz=128`;
            } catch (e) {
              // Fallback
            }

            return { ...item, title: cleanTitle, imageUrl };
          })
          .sort(
            (a, b) =>
              new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime(),
          )
          .slice(0, 5);

        setNews(parsedNews);
      } catch (error) {
        console.error('Failed to fetch news:', error);
      } finally {
        setLoadingNews(false);
      }
    };

    fetchNews();
  }, [holding?.companyName]);

  const handleOpenNews = async (url: string) => {
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch (error) {
      console.error('Error opening browser:', error);
    }
  };

  const stockTransactions = useMemo(() => {
    const clean = (symbol || '').trim().toUpperCase();
    const base = normalizeTickerKey(clean);
    return transactions
      .filter((t) => {
        const tClean = (t.symbol || '').trim().toUpperCase();
        return tClean === clean || (base && normalizeTickerKey(tClean) === base);
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, symbol]);

  const tickerData = usePortfolioStore((state) => {
    const clean = (symbol || '').trim().toUpperCase();
    const base = normalizeTickerKey(clean);
    return state.tickers.find((t) => {
      const tClean = (t.Tickers || '').trim().toUpperCase();
      return tClean === clean || (base && normalizeTickerKey(tClean) === base);
    });
  });

  const chartData = useMemo(() => {
    if (!tickerData) return [];

    const dataPoints = [
      { value: tickerData['Today - 7'], label: '7d' },
      { value: tickerData['Today - 6'], label: '6d' },
      { value: tickerData['Today - 5'], label: '5d' },
      { value: tickerData['Today - 4'], label: '4d' },
      { value: tickerData['Today - 3'], label: '3d' },
      { value: tickerData['Today - 2'], label: '2d' },
      { value: tickerData['Yesterday Close'], label: '1d' },
      { value: tickerData['Current Value'], label: 'Now' },
    ];

    // Filter out undefined/null values in case data is partial
    // (though if user says they added it, it should be there, but we need to handle gaps)
    // Actually, we should probably only define points that exist.
    // Assuming consecutive data:
    const validPoints = dataPoints
      .filter((p) => typeof p.value === 'number' && p.value > 0)
      .map((p) => ({
        value: p.value as number,
        label: '', // Empty label to hide X-axis text
        dataLabel: p.label, // Custom prop for tooltip
      }));

    return validPoints;
  }, [tickerData]);

  const isPositiveTrend = useMemo(() => {
    return (holding?.dayChangePercentage ?? 0) >= 0;
  }, [holding?.dayChangePercentage]);

  if (!holding) {
    return (
      <SafeAreaView
        style={[styles.container, { backgroundColor: currColors.background }]}
      >
        <Stack.Screen options={{ headerShown: false }} />
        <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
        <View
          style={[styles.header, { backgroundColor: currColors.background }]}
        >
          <BackButton />
        </View>
        <View
          style={[
            styles.centerContent,
            { backgroundColor: currColors.background },
          ]}
        >
          {isHydrating ? (
            <View style={{ alignItems: 'center', gap: 12 }}>
              <ActivityIndicator size="large" color={currColors.tint} />
              <ThemedText style={{ color: currColors.textSecondary, fontSize: 14 }}>
                Loading quote...
              </ThemedText>
            </View>
          ) : (
            <View style={{ alignItems: 'center', gap: 16 }}>
              <ThemedText style={[styles.errorText, { color: currColors.text }]}>
                Company details not found
              </ThemedText>
              <TouchableOpacity
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  if (symbol) {
                    setIsHydrating(true);
                    fetchSingleTicker(symbol).finally(() => setIsHydrating(false));
                  }
                }}
                style={{
                  paddingHorizontal: 20,
                  paddingVertical: 10,
                  borderRadius: 20,
                  backgroundColor: currColors.cardSecondary,
                  borderWidth: 1,
                  borderColor: currColors.border,
                }}
              >
                <ThemedText type="semiBold" style={{ color: currColors.tint, fontSize: 13 }}>
                  Retry
                </ThemedText>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: currColors.background }]}
      edges={['top', 'left', 'right']}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />

      {/* Header */}
      <View style={[styles.header, { backgroundColor: currColors.background }]}>
        <BackButton />
        <View style={styles.headerTitle}>
          <ThemedText
            type="semiBold"
            style={[styles.companyNameText, { color: currColors.text }]}
            numberOfLines={2}
          >
            {holding.companyName}
          </ThemedText>
        </View>
        <View style={{ width: 38 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) + 40 },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={true}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={currColors.tint}
            colors={[currColors.tint]}
          />
        }
      >
        {/* Hero Chart (7 Day Trend) */}

        {/* Main Price Card */}
        <View
          style={[
            styles.priceCard,
            {
              overflow: 'hidden',
              backgroundColor: currColors.card,
              borderColor: currColors.border,
            },
          ]}
        >
          {/* Background Chart */}
          {chartData.length > 2 && (
            <View
              style={{
                position: 'absolute',
                bottom: 0,
                left: -16,
                right: 0,
                top: 0,
                overflow: 'hidden',
              }}
              pointerEvents="none"
            >
              <View
                style={{ opacity: 0.15 }}
                pointerEvents="none"
              >
                <LineChart
                  data={chartData}
                  areaChart
                  curved
                  color={isPositiveTrend ? '#34C759' : '#FF3B30'}
                  startFillColor={
                    isPositiveTrend
                      ? 'rgba(52, 199, 89, 0.8)'
                      : 'rgba(255, 59, 48, 0.8)'
                  }
                  endFillColor={
                    isPositiveTrend
                      ? 'rgba(52, 199, 89, 0.1)'
                      : 'rgba(255, 59, 48, 0.1)'
                  }
                  thickness={5}
                  hideDataPoints
                  hideRules
                  hideYAxisText
                  hideAxesAndRules
                  yAxisOffset={
                    Math.min(...chartData.map((d) => d.value)) * 0.95
                  }
                  height={500}
                  width={SCREEN_WIDTH - 20}
                  adjustToWidth={true}
                  initialSpacing={0}
                  endSpacing={0}
                  disableScroll={true}
                  overflowBottom={0}
                  hideOrigin
                  xAxisThickness={0}
                  yAxisThickness={0}
                  showReferenceLine1={holding.quantity > 0 && holding.avgPrice > 0}
                  referenceLine1Position={holding.avgPrice}
                  referenceLine1Config={{
                    color: currColors.textSecondary,
                    thickness: 2,
                  }}
                />
              </View>
            </View>
          )}
          <View style={{ padding: 24 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <View style={{ flex: 1 }}>
                <View style={[styles.heroHeaderRow, { marginBottom: 4, justifyContent: 'flex-start', alignItems: 'center', gap: 8 }]}>
                  <ThemedText
                    style={[styles.heroLabel, { color: currColors.textSecondary }]}
                  >
                    {holding.quantity > 0 ? 'CURRENT VALUE' : 'CURRENT PRICE'}
                  </ThemedText>
                </View>
                <ThemedText style={[styles.heroValue, { color: currColors.text, marginBottom: 0 }]}>
                  {isPrivacyMode
                    ? '••••••'
                    : `${showCurrencySymbol ? '₹' : ''}${(holding.quantity > 0 ? holding.currentValue : holding.currentPrice).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`}
                </ThemedText>
              </View>

              {holding.logo && (
                <View
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: 12,
                    padding: 4,
                    marginLeft: 16,
                  }}
                >
                  <Image
                    source={{ uri: holding.logo }}
                    style={{ width: 44, height: 44, borderRadius: 8 }}
                    resizeMode="contain"
                  />
                </View>
              )}
            </View>

            <View
              style={[styles.dashedDivider, { borderColor: currColors.border }]}
            />

            <View style={styles.heroRow}>
              <ThemedText
                style={[
                  styles.heroRowLabel,
                  { color: currColors.textSecondary },
                ]}
              >
                {holding.quantity > 0 ? '1D returns' : '1D change'}
              </ThemedText>
              <ThemedText
                style={[
                  styles.heroRowValue,
                  {
                    color: isPrivacyMode
                      ? currColors.text
                      : holding.dayChange >= 0
                        ? '#34C759'
                        : '#FF3B30',
                  },
                ]}
              >
                {isPrivacyMode
                  ? '••••••'
                  : `${holding.dayChange >= 0 ? '+' : ''}${showCurrencySymbol ? '₹' : ''}${Math.abs(holding.quantity > 0 ? holding.dayChange : holding.dayChange).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} (${Math.abs(holding.dayChangePercentage).toFixed(2)}%)`}
              </ThemedText>
            </View>

            {holding.quantity > 0 && (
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
                        : holding.pnl >= 0
                          ? '#34C759'
                          : '#FF3B30',
                    },
                  ]}
                >
                  {isPrivacyMode
                    ? '••••••'
                    : `${holding.pnl >= 0 ? '+' : '-'}${showCurrencySymbol ? '₹' : ''}${Math.abs(holding.pnl).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} (${Math.abs(holding.pnlPercentage).toFixed(2)}%)`}
                </ThemedText>
              </View>
            )}

            {holding.quantity > 0 ? (
              <>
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
                    style={[
                      styles.heroRowValueWhite,
                      { color: currColors.text },
                    ]}
                  >
                    {isPrivacyMode
                      ? '••••••'
                      : `${showCurrencySymbol ? '₹' : ''}${holding.investedValue.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`}
                  </ThemedText>
                </View>

                <View style={styles.heroRow}>
                  <ThemedText
                    style={[
                      styles.heroRowLabel,
                      { color: currColors.textSecondary },
                    ]}
                  >
                    Quantity
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.heroRowValueWhite,
                      { color: currColors.text },
                    ]}
                  >
                    {holding.quantity}
                  </ThemedText>
                </View>

                <View style={styles.heroRow}>
                  <ThemedText
                    style={[
                      styles.heroRowLabel,
                      { color: currColors.textSecondary },
                    ]}
                  >
                    Current Price
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.heroRowValueWhite,
                      { color: currColors.text },
                    ]}
                  >
                    {showCurrencySymbol ? '₹' : ''}
                    {holding.currentPrice.toLocaleString('en-IN', {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 2,
                    })}
                  </ThemedText>
                </View>

                <View style={styles.heroRow}>
                  <ThemedText
                    style={[
                      styles.heroRowLabel,
                      { color: currColors.textSecondary },
                    ]}
                  >
                    Avg. Price
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.heroRowValueWhite,
                      { color: currColors.text },
                    ]}
                  >
                    {isPrivacyMode
                      ? '••••••'
                      : `${showCurrencySymbol ? '₹' : ''}${holding.avgPrice.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`}
                  </ThemedText>
                </View>
              </>
            ) : (
              <View style={styles.heroRow}>
                <ThemedText
                  style={[
                    styles.heroRowLabel,
                    { color: currColors.textSecondary },
                  ]}
                >
                  Current Price
                </ThemedText>
                <ThemedText
                  style={[styles.heroRowValueWhite, { color: currColors.text }]}
                >
                  {showCurrencySymbol ? '₹' : ''}
                  {holding.currentPrice.toLocaleString('en-IN', {
                    minimumFractionDigits: 0,
                    maximumFractionDigits: 2,
                  })}
                </ThemedText>
              </View>
            )}

            <View style={styles.heroRow}>
              <ThemedText
                style={[
                  styles.heroRowLabel,
                  { color: currColors.textSecondary },
                ]}
              >
                Market Cap
              </ThemedText>
              <ThemedText
                style={[styles.heroRowValueWhite, { color: currColors.text }]}
              >
                {holding.marketCap && holding.marketCap !== 'N/A' && Number(holding.marketCap) > 0
                  ? `${showCurrencySymbol ? '₹' : ''}${formatIndianNumber(Number(holding.marketCap))}`
                  : 'N/A'}
              </ThemedText>
            </View>

            <View style={styles.heroRow}>
              <ThemedText
                style={[
                  styles.heroRowLabel,
                  { color: currColors.textSecondary },
                ]}
              >
                Sector
              </ThemedText>
              <ThemedText
                style={[styles.heroRowValueWhite, { color: currColors.text }]}
                numberOfLines={1}
              >
                {holding.sector}
              </ThemedText>
            </View>

            <View style={styles.heroRow}>
              <ThemedText
                style={[
                  styles.heroRowLabel,
                  { color: currColors.textSecondary },
                ]}
              >
                P/E Valuation
              </ThemedText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {holding.PE && holding.PE !== 'N/A' && (
                  <View
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 2,
                      borderRadius: 6,
                      backgroundColor:
                        Number(holding.PE) < 15
                          ? 'rgba(48, 209, 88, 0.15)'
                          : Number(holding.PE) > 30
                            ? 'rgba(255, 69, 58, 0.15)'
                            : 'rgba(255, 214, 10, 0.15)',
                    }}
                  >
                    <ThemedText
                      style={{
                        fontSize: 10,
                        fontWeight: '600',
                        color:
                          Number(holding.PE) < 15
                            ? '#30D158'
                            : Number(holding.PE) > 30
                              ? '#FF453A'
                              : '#FFD60A',
                      }}
                    >
                      {Number(holding.PE) < 15
                        ? 'VALUED'
                        : Number(holding.PE) > 30
                          ? 'EXPENSIVE'
                          : 'NEUTRAL'}
                    </ThemedText>
                  </View>
                )}
                <ThemedText
                  style={[styles.heroRowValueWhite, { color: currColors.text }]}
                >
                  {holding.PE && holding.PE !== 'N/A' ? (typeof holding.PE === 'number' ? holding.PE.toFixed(1) : holding.PE) : 'N/A'}
                </ThemedText>
              </View>
            </View>

          </View>
        </View>

        {/* ─── Quick Action Pills Bar (Matches Gainbase Unified Design) ─── */}
        <View style={styles.actionPillRow}>
          <TouchableOpacity
            style={[
              styles.primaryActionPill,
              { backgroundColor: '#00C9A7', flex: holding.quantity > 0 ? 1.2 : 1 },
            ]}
            activeOpacity={0.8}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.push({
                pathname: '/add-transaction',
                params: {
                  symbol: holding.symbol || symbol || '',
                  type: 'BUY',
                  price: holding.currentPrice > 0 ? String(holding.currentPrice) : undefined,
                  broker: holding.broker && holding.broker !== 'N/A' ? holding.broker : undefined,
                },
              });
            }}
          >
            <ArrowUpRight size={16} color="#FFFFFF" />
            <ThemedText style={styles.primaryActionText}>
              {holding.quantity > 0 ? 'Buy More' : 'Buy'}
            </ThemedText>
          </TouchableOpacity>

          {holding.quantity > 0 && (
            <TouchableOpacity
              style={[
                styles.secondaryActionPill,
                {
                  backgroundColor: currColors.card,
                  borderColor: isDark ? 'rgba(255, 59, 48, 0.35)' : 'rgba(255, 59, 48, 0.25)',
                },
              ]}
              activeOpacity={0.8}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                router.push({
                  pathname: '/add-transaction',
                  params: {
                    symbol: holding.symbol || symbol || '',
                    type: 'SELL',
                    price: holding.currentPrice > 0 ? String(holding.currentPrice) : undefined,
                    broker: holding.broker && holding.broker !== 'N/A' ? holding.broker : undefined,
                  },
                });
              }}
            >
              <ArrowDownLeft size={16} color="#FF3B30" />
              <ThemedText style={[styles.secondaryActionText, { color: '#FF3B30' }]}>
                Sell
              </ThemedText>
            </TouchableOpacity>
          )}
        </View>

        {/* 52 Week Range */}
        {typeof holding.high52 === 'number' &&
          typeof holding.low52 === 'number' &&
          holding.high52 > 0 &&
          holding.low52 > 0 &&
          holding.assetType !== 'Mutual Fund' && (
            <View
              style={[
                styles.rangeCard,
                {
                  backgroundColor: currColors.card,
                  borderColor: currColors.border,
                },
              ]}
            >
              <ThemedText
                style={[
                  styles.sectionTitle,
                  { color: currColors.textSecondary, marginBottom: 16 },
                ]}
              >
                52 WEEK RANGE
              </ThemedText>

              <View style={styles.rangeRowContainer}>
                <View>
                  <ThemedText
                    style={[
                      styles.rangeLabel,
                      { color: currColors.textSecondary },
                    ]}
                  >
                    Low
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.rangeValueCompact,
                      { color: currColors.text },
                    ]}
                  >
                    {showCurrencySymbol ? '₹' : ''}
                    {holding.low52.toLocaleString('en-IN')}
                  </ThemedText>
                </View>

                <View style={styles.rangeBarContainer}>
                  <View
                    style={[
                      styles.rangeTrack,
                      { backgroundColor: currColors.border },
                    ]}
                  />
                  <View
                    style={[
                      styles.rangeFill,
                      {
                        backgroundColor:
                          (holding.currentPrice - holding.low52) /
                            (holding.high52 - holding.low52) >=
                          0.5
                            ? '#34C759'
                            : '#FF3B30',
                        width: `${Math.min(100, Math.max(0, ((holding.currentPrice - holding.low52) / (holding.high52 - holding.low52)) * 100))}%`,
                      },
                    ]}
                  />
                  <View
                    style={[
                      styles.rangeKnob,
                      {
                        left: `${Math.min(100, Math.max(0, ((holding.currentPrice - holding.low52) / (holding.high52 - holding.low52)) * 100))}%`,
                        borderColor: currColors.card,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.knobInner,
                        {
                          backgroundColor:
                            (holding.currentPrice - holding.low52) /
                              (holding.high52 - holding.low52) >=
                            0.5
                              ? '#34C759'
                              : '#FF3B30',
                        },
                      ]}
                    />
                  </View>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <ThemedText
                    style={[
                      styles.rangeLabel,
                      { color: currColors.textSecondary },
                    ]}
                  >
                    High
                  </ThemedText>
                  <ThemedText
                    style={[
                      styles.rangeValueCompact,
                      { color: currColors.text },
                    ]}
                  >
                    {showCurrencySymbol ? '₹' : ''}
                    {holding.high52.toLocaleString('en-IN')}
                  </ThemedText>
                </View>
              </View>
            </View>
          )}

        {/* Hide transactions if none exist */}
        {stockTransactions.length > 0 && (
          <>
            {/* Transactions History */}
            <ThemedText
              style={[styles.sectionTitle, { color: currColors.textSecondary }]}
            >
              HISTORY
            </ThemedText>
            <View
              style={[
                styles.historyList,
                {
                  backgroundColor: currColors.card,
                  borderColor: currColors.border,
                },
              ]}
            >
              {stockTransactions.map((item: any) => (
                <TouchableOpacity
                  key={item.id ? String(item.id) : `${item.symbol}-${item.date}`}
                  style={[
                    styles.historyItem,
                    { borderBottomColor: currColors.border },
                  ]}
                  activeOpacity={0.7}
                  onPress={() => {
                    if (item.id) {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push({
                        pathname: '/add-transaction',
                        params: { id: String(item.id) },
                      });
                    }
                  }}
                >
                  <View
                    style={[
                      styles.iconContainer,
                      {
                        backgroundColor:
                          item.type === 'BUY'
                            ? 'rgba(52, 199, 89, 0.15)'
                            : 'rgba(255, 59, 48, 0.15)',
                      },
                    ]}
                  >
                    {item.type === 'BUY' ? (
                      <ArrowUpRight size={20} color="#34C759" />
                    ) : (
                      <ArrowDownLeft size={20} color="#FF3B30" />
                    )}
                  </View>
                  <View style={styles.historyInfo}>
                    <ThemedText
                      style={[styles.historyType, { color: currColors.text }]}
                    >
                      {item.type === 'BUY' ? 'Bought' : 'Sold'}
                    </ThemedText>
                    <ThemedText
                      style={[
                        styles.historyDate,
                        { color: currColors.textSecondary },
                      ]}
                      numberOfLines={1}
                    >
                      {format(new Date(item.date), 'MMM dd, yyyy')}
                      {item.broker?.trim() ? ` • ${item.broker.trim()}` : ''}
                    </ThemedText>
                  </View>
                  <View style={styles.historyAmount}>
                    <ThemedText
                      style={[styles.historyValue, { color: currColors.text }]}
                    >
                      {isPrivacyMode
                        ? '••••••'
                        : `${showCurrencySymbol ? '₹' : ''}${(item.quantity * item.price).toLocaleString()}`}
                    </ThemedText>
                    <ThemedText
                      style={[
                        styles.historyDetails,
                        { color: currColors.textSecondary },
                      ]}
                    >
                      Qty: {item.quantity} @{' '}
                      {isPrivacyMode ? '••••••' : item.price.toLocaleString()}
                    </ThemedText>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}

        {/* News Section */}
        <ThemedText
          style={[
            styles.sectionTitle,
            { color: currColors.textSecondary, marginTop: 24 },
          ]}
        >
          LATEST NEWS
        </ThemedText>
        {loadingNews ? (
          <View style={styles.newsLoadingContainer}>
            <ThemedText style={{ color: currColors.textSecondary, fontSize: 13 }}>
              Loading news...
            </ThemedText>
          </View>
        ) : news.length === 0 ? (
          <View
            style={[
              styles.emptyNewsCard,
              {
                backgroundColor: currColors.card,
                borderColor: currColors.border,
              },
            ]}
          >
            <ThemedText style={{ color: currColors.textSecondary, fontSize: 13 }}>
              No recent news.
            </ThemedText>
          </View>
        ) : (
          <View
            style={[
              styles.newsList,
              {
                backgroundColor: currColors.card,
                borderColor: currColors.border,
              },
            ]}
          >
            {news.map((item, index) => (
              <TouchableOpacity
                key={index}
                style={[
                  styles.newsItem,
                  { borderBottomColor: currColors.border },
                  index === news.length - 1 && { borderBottomWidth: 0 },
                ]}
                onPress={() => handleOpenNews(item.link)}
                activeOpacity={0.7}
              >
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.newsSourceRow}>
                      <ThemedText style={[styles.newsSource, { color: '#007AFF' }]}>
                        {item.source.toUpperCase()}
                      </ThemedText>
                      <ThemedText
                        style={[
                          styles.newsDate,
                          { color: currColors.textSecondary },
                        ]}
                      >
                        {item.pubDate.split(' ').slice(1, 4).join(' ')}
                      </ThemedText>
                    </View>
                    <ThemedText
                      style={[styles.newsTitle, { color: currColors.text }]}
                      numberOfLines={3}
                    >
                      {item.title}
                    </ThemedText>
                  </View>
                  {item.imageUrl && (
                    <Image
                      source={{ uri: item.imageUrl }}
                      style={{
                        width: 50,
                        height: 50,
                        borderRadius: 8,
                        backgroundColor: '#FFFFFF',
                      }}
                      resizeMode="contain"
                    />
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  symbol: {
    color: '#8E8E93',
    fontSize: 12,
  },
  companyNameText: {
    fontSize: 17,
    textAlign: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 16,
  },
  priceCard: {
    borderRadius: 24,
    marginBottom: 16,
    borderWidth: 1,
  },
  priceHeader: {
    marginBottom: 16,
  },
  currentPriceLabel: {
    color: '#8E8E93',
    fontSize: 12,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  currentPrice: {
    fontSize: 32,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    marginBottom: 16,
  },
  pnlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pnlLabel: {
    color: '#8E8E93',
    fontSize: 12,
    marginBottom: 6,
  },
  pnlValueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pnlValue: {
    fontSize: 18,
    fontWeight: '500',
  },
  sectionTitle: {
    color: '#8E8E93',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 16,
    marginLeft: 4,
  },
  historyList: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  historyInfo: {
    flex: 1,
  },
  historyType: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  historyDate: {
    color: '#8E8E93',
    fontSize: 12,
  },
  historyAmount: {
    alignItems: 'flex-end',
  },
  historyValue: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  historyDetails: {
    color: '#8E8E93',
    fontSize: 11,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  heroLabel: {
    color: '#8E8E93',
    fontSize: 11,
    fontWeight: '400',
    letterSpacing: 1,
    textTransform: 'uppercase',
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
  rangeCard: {
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
  },
  rangeRowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rangeLabel: {
    fontSize: 10,
    marginBottom: 2,
  },
  rangeValueCompact: {
    fontSize: 13,
    fontWeight: '600',
  },
  rangeBarContainer: {
    flex: 1,
    height: 24, // Enough for knob
    justifyContent: 'center',
  },
  rangeTrack: {
    height: 5,
    borderRadius: 2.5,
    width: '100%',
  },
  rangeFill: {
    height: 5,
    borderRadius: 2.5,
    position: 'absolute',
    left: 0,
  },
  rangeKnob: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFF',
    borderWidth: 2,
    position: 'absolute',
    marginLeft: -8, // Center knob
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 2,
  },
  knobInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },

  heroChartContainer: {
    marginBottom: 16,
    marginHorizontal: -16, // Negative margin to hit edges
    overflow: 'hidden',
  },
  newsList: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  newsItem: {
    padding: 16,
    borderBottomWidth: 1,
  },
  newsSourceRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  newsSource: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  newsDate: {
    fontSize: 10,
  },
  newsTitle: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
  },
  newsLoadingContainer: {
    padding: 24,
    alignItems: 'center',
  },
  emptyNewsCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
  },
  analyticsCard: {
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
  },
  analyticsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  analyticsItem: {
    flex: 1,
    alignItems: 'center',
  },
  analyticsLabel: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    textAlign: 'center',
  },
  analyticsValue: {
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
  },
  analyticsSubtext: {
    fontSize: 10,
    color: '#8E8E93',
    marginTop: 4,
  },
  verticalDivider: {
    width: 1,
    height: 40,
    marginHorizontal: 16,
  },
  actionPillRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  primaryActionPill: {
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'Outfit_600SemiBold',
  },
  secondaryActionPill: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryActionText: {
    fontSize: 14,
    fontFamily: 'Outfit_600SemiBold',
  },
});
