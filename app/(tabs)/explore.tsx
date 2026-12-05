import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';

import { MASTER_STOCKS_LIST } from '@/constants/NSE_COMPANIES';
import { usePortfolioStore } from '@/store/usePortfolioStore';
import { Ticker } from '@/types';
import { getCompanyLogoUrl } from '@/services/logoService';
import {
  searchTwelveDataSymbols,
  TwelveDataSearchResultItem,
} from '@/services/TwelveDataService';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { TrendingUp, Globe, Star, SlidersHorizontal, Search, XCircle, Clock } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { SafeAreaView } from 'react-native-safe-area-context';

const SCREEN_WIDTH = Dimensions.get('window').width;

const CHART_COLORS = [
  '#0A84FF',
  '#5E5CE6',
  '#BF5AF2',
  '#FF2D55',
  '#FF9F0A',
  '#FFD60A',
  '#30D158',
  '#64D2FF',
  '#FF375F',
  '#32D74B',
];

export default function ExploreScreen() {
  const fetchTickers = usePortfolioStore((state) => state.fetchTickers);
  const fetchSingleTicker = usePortfolioStore((state) => state.fetchSingleTicker);
  const tickers = usePortfolioStore((state) => state.tickers);
  const showCurrencySymbol = usePortfolioStore(
    (state) => state.showCurrencySymbol,
  );
  const recentSearches = usePortfolioStore((state) => state.recentSearches);
  const addRecentSearch = usePortfolioStore((state) => state.addRecentSearch);
  const clearRecentSearches = usePortfolioStore(
    (state) => state.clearRecentSearches,
  );
  const watchlist = usePortfolioStore((state) => state.watchlist);
  const toggleWatchlist = usePortfolioStore((state) => state.toggleWatchlist);
  const router = useRouter();

  const colorScheme = useColorScheme() ?? 'dark';
  const currColors = Colors[colorScheme];

  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filterAssetType, setFilterAssetType] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [remoteResults, setRemoteResults] = useState<TwelveDataSearchResultItem[]>([]);
  const [isSearchingRemote, setIsSearchingRemote] = useState(false);

  const { sector: paramSector } = useLocalSearchParams<{ sector?: string }>();

  useEffect(() => {
    if (paramSector) {
      router.push(`/sector-details/${encodeURIComponent(paramSector)}`);
    }
  }, [paramSector]);

  useEffect(() => {
    const init = async () => {
      if (tickers.length === 0) {
        setLoading(true);
        await fetchTickers();
        setLoading(false);
      }
    };
    init();
  }, []);

  // Master stock map for instant symbol <-> company name matching
  const masterNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of MASTER_STOCKS_LIST) {
      map.set(m.symbol.toUpperCase(), m.name.toLowerCase());
    }
    return map;
  }, []);

  const filteredTickers = useMemo(() => {
    let result = tickers.filter(
      (t) => t && t.Tickers && t['Asset Type'] !== 'Index',
    );
    if (searchQuery && searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      result = result.filter((item) => {
        const sym = (item.Tickers || '').toLowerCase();
        const name = (item['Company Name'] || '').toLowerCase();
        const rawSym = (item.Tickers || '')
          .toUpperCase()
          .replace(/^(NSE|BOM|BSE|NASDAQ|NYSE|INDEX|INDEXNSE|INDEXBOM|INDEXSP|MUTF_IN|MUTF):/i, '');
        const masterName = masterNameMap.get(rawSym) || '';
        return (
          sym.includes(query) ||
          name.includes(query) ||
          rawSym.toLowerCase().includes(query) ||
          masterName.includes(query)
        );
      });
    } else if (!isSearchFocused) {
      // If no search query and search not focused, only show watchlist
      result = result.filter((item) => watchlist.includes(item.Tickers));
    } else {
      // If no search query but search is focused, don't show watchlist
      result = [];
    }

    if (filterAssetType) {
      result = result.filter((item) => item['Asset Type'] === filterAssetType);
    }

    return [...result].sort((a, b) => {
      if (searchQuery) {
        // Items with known prices first
        const aHasPrice = (a['Current Value'] || 0) > 0 ? 1 : 0;
        const bHasPrice = (b['Current Value'] || 0) > 0 ? 1 : 0;
        if (aHasPrice !== bHasPrice) return bHasPrice - aHasPrice;
      }
      const aCurrent = a['Current Value'] || 0;
      const aYesterday = a['Yesterday Close'] || aCurrent;
      const aChange =
        aYesterday !== 0 ? ((aCurrent - aYesterday) / aYesterday) * 100 : 0;

      const bCurrent = b['Current Value'] || 0;
      const bYesterday = b['Yesterday Close'] || bCurrent;
      const bChange =
        bYesterday !== 0 ? ((bCurrent - bYesterday) / bYesterday) * 100 : 0;

      return bChange - aChange;
    });
  }, [tickers, searchQuery, filterAssetType, watchlist, isSearchFocused, masterNameMap]);

  // Debounced Twelve Data Market Data Remote Search
  useEffect(() => {
    const cleanQuery = searchQuery.trim();
    if (cleanQuery.length < 2) {
      setRemoteResults([]);
      setIsSearchingRemote(false);
      return;
    }

    const timer = setTimeout(async () => {
      setIsSearchingRemote(true);
      try {
        const results = await searchTwelveDataSymbols(cleanQuery);
        setRemoteResults(results);
      } catch (err) {
        console.warn('[Explore] Remote Twelve Data search error:', err);
      } finally {
        setIsSearchingRemote(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await fetchTickers();
    setRefreshing(false);
  }, [fetchTickers]);

  const indicesData = useMemo(() => {
    return tickers.filter((t) => t['Asset Type'] === 'Index');
  }, [tickers]);

  const uniqueAssetTypes = useMemo(() => {
    const assetTypes = new Set<string>([
      'Equity',
      'ETF',
      'Mutual Fund',
      ...tickers.map((t) => t['Asset Type']).filter((t): t is string => !!t && t !== 'Index'),
    ]);
    return Array.from(assetTypes).sort();
  }, [tickers]);

  const renderItem = ({ item, index }: { item: Ticker; index: number }) => {
    const currentValue = item['Current Value'] || 0;
    const yesterdayClose = item['Yesterday Close'] || currentValue;
    const change = currentValue - yesterdayClose;
    const changePercentage =
      yesterdayClose !== 0 ? (change / yesterdayClose) * 100 : 0;
    const isPositive = change >= 0;
    const companyName = item['Company Name'] || '?';

    return (
      <TouchableOpacity
        style={[styles.companyItem, { borderBottomColor: currColors.border }]}
        activeOpacity={0.7}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          addRecentSearch(companyName);
          if (currentValue === 0) {
            fetchSingleTicker(item.Tickers);
          }
          router.push(`/stock-details/${item.Tickers}`);
        }}
      >
        <View style={styles.itemLeft}>
          <View
            style={[
              styles.holdingIcon,
              !item.Logo && {
                backgroundColor:
                  CHART_COLORS[index % CHART_COLORS.length] + '22',
              },
            ]}
          >
            {item.Logo ? (
              <View
                style={{
                  backgroundColor: '#FFFFFF',
                  borderRadius: 12,
                  padding: 3,
                }}
              >
                <Image
                  source={{ uri: item.Logo }}
                  style={{ width: 40, height: 40, borderRadius: 10 }}
                  resizeMode="contain"
                />
              </View>
            ) : (
              <ThemedText
                style={[
                  styles.iconLetter,
                  { color: CHART_COLORS[index % CHART_COLORS.length] },
                ]}
              >
                {companyName[0]?.toUpperCase() || '?'}
              </ThemedText>
            )}
          </View>
          <View style={styles.infoCol}>
            <ThemedText
              style={[styles.companyName, { color: currColors.text }]}
              numberOfLines={1}
            >
              {companyName}
            </ThemedText>
            <View style={styles.tickerRow}>
              <ThemedText
                style={[styles.tickerText, { color: currColors.textSecondary }]}
              >
                {item.Tickers?.split(':').pop() || item.Tickers}
              </ThemedText>
              {item['Asset Type'] && (
                <>
                  <View
                    style={[
                      styles.tagDot,
                      { backgroundColor: currColors.border },
                    ]}
                  />
                  <ThemedText
                    style={[
                      styles.assetTag,
                      { color: currColors.textSecondary },
                    ]}
                  >
                    {item['Asset Type']}
                  </ThemedText>
                </>
              )}
            </View>
          </View>
        </View>
        <View style={styles.itemRight}>
          <View style={styles.priceRow}>
            <View style={{ alignItems: 'flex-end', marginRight: 12 }}>
              {currentValue > 0 ? (
                <>
                  <ThemedText style={[styles.currentPrice, { color: currColors.text }]}>
                    {showCurrencySymbol ? '₹' : ''}
                    {currentValue.toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </ThemedText>
                  <View
                    style={[
                      styles.changeBadge,
                      {
                        backgroundColor: isPositive
                          ? 'rgba(76, 175, 80, 0.1)'
                          : 'rgba(244, 67, 54, 0.1)',
                      },
                    ]}
                  >
                    <TrendingUp
                      size={12}
                      color={isPositive ? '#34C759' : '#FF3B30'}
                      style={{
                        transform: [{ rotate: isPositive ? '0deg' : '180deg' }],
                      }}
                    />
                    <ThemedText
                      style={[
                        styles.changeText,
                        { color: isPositive ? '#34C759' : '#FF3B30' },
                      ]}
                    >
                      {Math.abs(changePercentage).toFixed(2)}%
                    </ThemedText>
                  </View>
                </>
              ) : (
                <View
                  style={{
                    backgroundColor: currColors.cardSecondary,
                    paddingHorizontal: 8,
                    paddingVertical: 4,
                    borderRadius: 6,
                  }}
                >
                  <ThemedText
                    style={{
                      color: currColors.tint,
                      fontSize: 12,
                      fontWeight: '600',
                    }}
                  >
                    Live Quote
                  </ThemedText>
                </View>
              )}
            </View>
            <TouchableOpacity
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                toggleWatchlist(item.Tickers);
              }}
              style={styles.starButton}
            >
              <Star
                size={20}
                color={
                  watchlist.includes(item.Tickers)
                    ? '#FFD700'
                    : currColors.textSecondary
                }
                fill={
                  watchlist.includes(item.Tickers)
                    ? '#FFD700'
                    : 'transparent'
                }
                strokeWidth={1.8}
              />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderSearchFocusView = () => {
    if (!isSearchFocused || searchQuery.length > 0) return null;

    return (
      <View style={styles.focusView}>
        {recentSearches.length > 0 && (
          <View style={styles.focusSection}>
            <View style={styles.focusHeader}>
              <ThemedText
                style={[
                  styles.sectionTitle,
                  { color: currColors.textSecondary },
                ]}
              >
                RECENT SEARCHES
              </ThemedText>
              <TouchableOpacity onPress={clearRecentSearches}>
                <ThemedText
                  style={[styles.clearAllText, { color: currColors.tint }]}
                >
                  Clear All
                </ThemedText>
              </TouchableOpacity>
            </View>
            <View style={styles.historyChips}>
              {recentSearches.slice(0, 4).map((term, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.historyChip,
                    {
                      backgroundColor: currColors.card,
                      borderColor: currColors.border,
                    },
                  ]}
                  onPress={() => setSearchQuery(term)}
                >
                  <Clock
                    size={14}
                    color={currColors.textSecondary}
                  />
                  <ThemedText
                    style={[styles.historyChipText, { color: currColors.text }]}
                  >
                    {term}
                  </ThemedText>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: currColors.background }]}
      edges={['top', 'left', 'right']}
    >
      <View
        style={[styles.container, { backgroundColor: currColors.background }]}
      >
        <View
          style={[styles.header, { backgroundColor: currColors.background }]}
        >
          <View style={styles.headerTop}>
            <View
              style={[
                styles.searchContainer,
                { backgroundColor: currColors.card },
              ]}
            >
              <Search
                size={18}
                color={currColors.textSecondary}
                style={styles.searchIcon}
              />
              <TextInput
                style={[styles.searchInput, { color: currColors.text }]}
                placeholder="Search companies or tickers"
                placeholderTextColor={currColors.textSecondary}
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoCapitalize="none"
                autoCorrect={false}
                onFocus={() => setIsSearchFocused(true)}
                onBlur={() => {
                  setTimeout(() => setIsSearchFocused(false), 200);
                }}
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setSearchQuery('');
                  }}
                  style={styles.clearButton}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <XCircle
                    size={18}
                    color={currColors.textSecondary}
                  />
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity
              style={[
                styles.filterToggle,
                { backgroundColor: currColors.card },
              ]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setShowFilters(!showFilters);
              }}
            >
              <SlidersHorizontal
                size={18}
                color={showFilters ? currColors.tint : currColors.text}
              />
            </TouchableOpacity>
          </View>

          {showFilters && (
            <View style={styles.filtersContainer}>
              {uniqueAssetTypes.length > 0 && (
                <View style={styles.filterRow}>
                  <ThemedText
                    style={[
                      styles.filterLabel,
                      { color: currColors.textSecondary },
                    ]}
                  >
                    Asset Type
                  </ThemedText>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    showsVerticalScrollIndicator={false}
                  >
                    <TouchableOpacity
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: currColors.card,
                          borderColor: currColors.border,
                        },
                        filterAssetType === null && styles.filterChipActive,
                      ]}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setFilterAssetType(null);
                      }}
                    >
                      <ThemedText
                        style={[
                          styles.filterChipText,
                          { color: currColors.textSecondary },
                          filterAssetType === null &&
                            styles.filterChipTextActive,
                        ]}
                      >
                        All
                      </ThemedText>
                    </TouchableOpacity>
                    {uniqueAssetTypes.map((at) => (
                      <TouchableOpacity
                        key={at}
                        style={[
                          styles.filterChip,
                          {
                            backgroundColor: currColors.card,
                            borderColor: currColors.border,
                          },
                          filterAssetType === at && styles.filterChipActive,
                        ]}
                        onPress={() => {
                          Haptics.impactAsync(
                            Haptics.ImpactFeedbackStyle.Light,
                          );
                          setFilterAssetType(at);
                        }}
                      >
                        <ThemedText
                          style={[
                            styles.filterChipText,
                            { color: currColors.textSecondary },
                            filterAssetType === at &&
                              styles.filterChipTextActive,
                          ]}
                        >
                          {at}
                        </ThemedText>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>
          )}
        </View>

        {loading && tickers.length === 0 ? (
          <View
            style={[
              styles.centered,
              { backgroundColor: currColors.background },
            ]}
          >
            <ActivityIndicator size="large" color={currColors.tint} />
          </View>
        ) : (
          <FlatList
            data={filteredTickers}
            keyExtractor={(item) => item.Tickers}
            renderItem={renderItem}
            ListHeaderComponent={
              <>
                <MarketRibbon
                  indicesData={indicesData}
                  isVisible={
                    !searchQuery && !filterAssetType && !isSearchFocused
                  }
                  currColors={currColors}
                />
                {renderSearchFocusView()}
                {searchQuery || filterAssetType ? (
                  <View style={[styles.sectionHeader, { marginTop: 10 }]}>
                    <ThemedText
                      style={[
                        styles.sectionTitle,
                        { color: currColors.textSecondary },
                      ]}
                    >
                      SEARCH RESULTS
                    </ThemedText>
                  </View>
                ) : !isSearchFocused ? (
                  <View style={[styles.sectionHeader, { marginTop: 4 }]}>
                    <ThemedText
                      style={[
                        styles.sectionTitle,
                        { color: currColors.textSecondary },
                      ]}
                    >
                      WATCHLIST
                    </ThemedText>
                  </View>
                ) : null}
              </>
            }
            contentContainerStyle={[
              styles.listContent,
              { backgroundColor: currColors.background },
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={currColors.text}
              />
            }
            ListEmptyComponent={
              isSearchFocused && !searchQuery ? undefined : (
                <View style={styles.emptyContainer}>
                  {isSearchingRemote ? (
                    <>
                      <ActivityIndicator
                        size="large"
                        color={currColors.tint}
                        style={{ marginBottom: 16 }}
                      />
                      <ThemedText
                        style={[
                          styles.emptyText,
                          {
                            color: currColors.textSecondary,
                            textAlign: 'center',
                          },
                        ]}
                      >
                        Searching...
                      </ThemedText>
                    </>
                  ) : remoteResults.length > 0 ? null : (
                    <>
                      {searchQuery ? (
                        <Search
                          size={40}
                          color={currColors.textSecondary}
                          strokeWidth={1.5}
                          style={{ marginBottom: 14 }}
                        />
                      ) : (
                        <Star
                          size={40}
                          color={currColors.textSecondary}
                          strokeWidth={1.5}
                          style={{ marginBottom: 14 }}
                        />
                      )}
                      <ThemedText
                        style={[
                          styles.emptyText,
                          {
                            color: currColors.textSecondary,
                            textAlign: 'center',
                          },
                        ]}
                      >
                        {searchQuery
                          ? `No stocks found for "${searchQuery}"`
                          : 'Your watchlist is empty.\nSearch for companies to add them.'}
                      </ThemedText>
                    </>
                  )}
                </View>
              )
            }
            ListFooterComponent={
              searchQuery && searchQuery.trim().length >= 2 ? (
                <View style={{ marginTop: 16, paddingBottom: 110 }}>
                  {(remoteResults.length > 0 || isSearchingRemote) && (
                    <View
                      style={[
                        styles.sectionHeader,
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: 8,
                        },
                      ]}
                    >
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <Globe size={12} color={currColors.textSecondary} />
                        <ThemedText
                          style={[
                            styles.sectionTitle,
                            { color: currColors.textSecondary },
                          ]}
                        >
                          GLOBAL STOCKS
                        </ThemedText>
                      </View>
                      {isSearchingRemote && (
                        <ActivityIndicator
                          size="small"
                          color={currColors.tint}
                        />
                      )}
                    </View>
                  )}

                  {remoteResults.map((item, index) => {
                    const formattedSym =
                      item.exchange &&
                      (item.exchange === 'NSE' || item.exchange === 'BSE')
                        ? `${item.symbol}:${item.exchange}`
                        : item.symbol;

                    return (
                      <TouchableOpacity
                        key={`${item.symbol}-${item.exchange}-${index}`}
                        style={[
                          styles.companyItem,
                          { borderBottomColor: currColors.border },
                        ]}
                        activeOpacity={0.7}
                        onPress={async () => {
                          Haptics.impactAsync(
                            Haptics.ImpactFeedbackStyle.Light
                          );
                          addRecentSearch(
                            item.instrument_name || item.symbol
                          );
                          fetchSingleTicker(formattedSym);
                          router.push({
                            pathname: '/stock-details/[symbol]',
                            params: {
                              symbol: formattedSym,
                              name: item.instrument_name,
                              exchange: item.exchange,
                              country: item.country,
                            },
                          });
                        }}
                      >
                        <View style={styles.itemLeft}>
                          <View
                            style={[
                              styles.holdingIcon,
                              {
                                backgroundColor:
                                  CHART_COLORS[
                                    index % CHART_COLORS.length
                                  ] + '22',
                              },
                            ]}
                          >
                            <ThemedText
                              style={[
                                styles.iconLetter,
                                {
                                  color:
                                    CHART_COLORS[
                                      index % CHART_COLORS.length
                                    ],
                                },
                              ]}
                            >
                              {item.instrument_name?.[0]?.toUpperCase() ||
                                item.symbol[0]?.toUpperCase() ||
                                '?'}
                            </ThemedText>
                          </View>
                          <View style={styles.infoCol}>
                            <ThemedText
                              style={[
                                styles.companyName,
                                { color: currColors.text },
                              ]}
                              numberOfLines={1}
                            >
                              {item.instrument_name}
                            </ThemedText>
                            <View style={styles.tickerRow}>
                              <ThemedText
                                style={[
                                  styles.tickerText,
                                  { color: currColors.textSecondary },
                                ]}
                              >
                                {item.symbol}
                              </ThemedText>
                              {item.exchange ? (
                                <>
                                  <View
                                    style={[
                                      styles.tagDot,
                                      { backgroundColor: currColors.border },
                                    ]}
                                  />
                                  <ThemedText
                                    style={[
                                      styles.assetTag,
                                      {
                                        color: currColors.tint,
                                        fontWeight: '600',
                                      },
                                    ]}
                                  >
                                    {item.exchange}
                                  </ThemedText>
                                </>
                              ) : null}
                              {item.country ? (
                                <>
                                  <View
                                    style={[
                                      styles.tagDot,
                                      { backgroundColor: currColors.border },
                                    ]}
                                  />
                                  <ThemedText
                                    style={[
                                      styles.assetTag,
                                      { color: currColors.textSecondary },
                                    ]}
                                  >
                                    {item.country}
                                  </ThemedText>
                                </>
                              ) : null}
                            </View>
                          </View>
                        </View>
                        <View style={styles.itemRight}>
                          <View
                            style={{
                              backgroundColor: currColors.cardSecondary,
                              paddingHorizontal: 10,
                              paddingVertical: 5,
                              borderRadius: 8,
                            }}
                          >
                            <ThemedText
                              style={{
                                color: currColors.tint,
                                fontSize: 12,
                                fontWeight: '600',
                              }}
                            >
                              Live Quote
                            </ThemedText>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : undefined
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const MarketRibbon = ({
  indicesData,
  isVisible,
  currColors,
}: {
  indicesData: Ticker[];
  isVisible: boolean;
  currColors: any;
}) => {
  if (!isVisible || indicesData.length === 0) return null;

  return (
    <View style={styles.ribbonContainer}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[
          styles.ribbonContent,
          { paddingHorizontal: 16 },
        ]}
      >
        {indicesData.map((item, index) => {
          const currentValue = item['Current Value'] ?? 0;
          const yesterdayClose = item['Yesterday Close'] ?? currentValue;
          const change = currentValue - yesterdayClose;
          const changePercentage =
            yesterdayClose !== 0 ? (change / yesterdayClose) * 100 : 0;
          const isPositive = change >= 0;

          return (
            <View
              key={`${item.Tickers}-${index}`}
              style={[styles.tickerItem, { backgroundColor: currColors.card }]}
            >
              <ThemedText
                style={[
                  styles.tickerLabel,
                  { color: currColors.text, marginRight: 8 },
                ]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {item['Company Name'] || item.Tickers}
              </ThemedText>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
              >
                <ThemedText style={[styles.tickerPrice, { color: currColors.text }]}>
                  {currentValue.toLocaleString('en-IN', {
                    maximumFractionDigits: 2,
                  })}
                </ThemedText>
                <View style={styles.tickerChangeContainer}>
                  <TrendingUp
                    size={12}
                    color={isPositive ? '#34C759' : '#FF3B30'}
                    style={{
                      marginRight: 2,
                      transform: [{ rotate: isPositive ? '0deg' : '180deg' }],
                    }}
                  />
                  <ThemedText
                    style={[
                      styles.tickerChange,
                      { color: isPositive ? '#34C759' : '#FF3B30' },
                    ]}
                  >
                    {Math.abs(changePercentage).toFixed(2)}%
                  </ThemedText>
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingTop: 16,
    paddingBottom: 15,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    height: '100%',
    fontFamily: 'Outfit_400Regular',
  },
  clearButton: {
    padding: 4,
  },
  filterToggle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filtersContainer: {
    marginTop: 15,
    paddingBottom: 5,
  },
  filterRow: {
    paddingHorizontal: 16,
    marginBottom: 15,
  },
  filterLabel: {
    color: '#8E8E93',
    fontSize: 11,
    marginBottom: 8,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 10,
    borderWidth: 1,
  },
  filterChipActive: {
    backgroundColor: '#007AFF',
    borderColor: '#0A84FF',
  },
  filterChipText: {
    color: '#8E8E93',
    fontSize: 13,
    fontWeight: '400',
  },
  filterChipTextActive: {
    color: '#FFF',
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 110,
  },
  companyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: 1,
  },
  itemLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 10,
  },
  holdingIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconLetter: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '500',
  },
  infoCol: {
    flex: 1,
  },
  companyName: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  tickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tickerText: {
    fontSize: 12,
    fontWeight: '500',
  },
  tagDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    marginHorizontal: 8,
  },
  assetTag: {
    fontSize: 11,
    fontWeight: '400',
  },
  itemRight: {
    alignItems: 'flex-end',
  },
  currentPrice: {
    fontSize: 14,
    fontWeight: '400',
    marginBottom: 4,
  },
  changeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  changeText: {
    fontSize: 12,
    fontWeight: '400',
    marginLeft: 4,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starButton: {
    padding: 4,
  },
  emptyContainer: {
    marginTop: 100,
    alignItems: 'center',
  },
  emptyText: {
    color: '#8E8E93',
    fontSize: 16,
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  ribbonContainer: {
    height: 50,
    backgroundColor: 'transparent',
    marginBottom: 24,
    marginHorizontal: -16,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  ribbonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  tickerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  tickerLabel: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '500',
  },
  tickerPrice: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '500',
  },
  tickerChangeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  tickerChange: {
    fontSize: 11,
    fontWeight: '500',
  },
  focusView: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  focusSection: {
    marginBottom: 24,
  },
  focusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  clearAllText: {
    fontSize: 12,
    fontWeight: '600',
  },
  historyChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  historyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  historyChipText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
