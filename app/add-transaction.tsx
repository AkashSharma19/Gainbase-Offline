import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';

import { usePortfolioStore } from '@/store/usePortfolioStore';
import { useMoneyStore } from '@/store/useMoneyStore';
import { BankLogo, resolveBrokerBrandLogo } from '@/components/BankLogo';
import { Ticker, TransactionType } from '@/types';
import { getCompanyLogoUrl } from '@/services/logoService';
import {
  searchTwelveDataSymbols,
  TwelveDataSearchResultItem,
} from '@/services/TwelveDataService';
import { MASTER_STOCKS_LIST } from '@/constants/NSE_COMPANIES';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Check, ChevronRight, Globe, Search, X } from 'lucide-react-native';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import { ThemedText } from '@/components/ThemedText';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatIndianAmount, parseIndianAmount } from '@/utils/formatters';

export default function AddTransactionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    id,
    symbol: initialSymbol,
    type: initialType,
    price: initialPrice,
    broker: initialBroker,
  } = useLocalSearchParams<{
    id?: string;
    symbol?: string;
    type?: TransactionType;
    price?: string;
    broker?: string;
  }>();
  const {
    addTransaction,
    updateTransaction,
    transactions,
    tickers,
    fetchTickers,
    fetchSingleTicker,
    showCurrencySymbol,
  } = usePortfolioStore();

  const colorScheme = useColorScheme() ?? 'dark';
  const currColors = Colors[colorScheme];

  const editingTransaction = useMemo(
    () => (id ? transactions.find((t) => String(t.id) === String(id)) : null),
    [id, transactions],
  );

  const [symbol, setSymbol] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [type, setType] = useState<TransactionType>('BUY');
  const [date, setDate] = useState(new Date());
  const [broker, setBroker] = useState('');
  // Currency fixed to INR for now as per previous context, can be expanded
  const [currency, setCurrency] = useState('INR');

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showSymbolModal, setShowSymbolModal] = useState(false);
  const [showBrokerModal, setShowBrokerModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Calculate holdings map for badges and guards
  const holdingsMap = useMemo(() => {
    const map = new Map<string, number>();
    transactions.forEach((t) => {
      const sym = t.symbol.toUpperCase();
      const current = map.get(sym) || 0;
      if (t.type === 'BUY') map.set(sym, current + t.quantity);
      else map.set(sym, Math.max(0, current - t.quantity));
    });
    return map;
  }, [transactions]);

  const currentSymbolHolding = useMemo(() => {
    if (!symbol) return 0;
    return holdingsMap.get(symbol.toUpperCase()) || 0;
  }, [symbol, holdingsMap]);

  const isOverselling = useMemo(() => {
    if (type !== 'SELL') return false;
    const qty = parseFloat(quantity);
    if (isNaN(qty)) return false;
    return qty > currentSymbolHolding;
  }, [type, quantity, currentSymbolHolding]);

  // Initial load
  useEffect(() => {
    fetchTickers();
    if (editingTransaction) {
      setSymbol(editingTransaction.symbol);
      setQuantity(editingTransaction.quantity.toString());
      setPrice(editingTransaction.price.toString());
      setType(editingTransaction.type);
      setDate(new Date(editingTransaction.date));
      setCurrency(editingTransaction.currency || 'INR');
      setBroker(editingTransaction.broker || '');
    } else {
      if (initialSymbol) {
        const cleanSym = String(initialSymbol).trim();
        setSymbol(cleanSym);
        fetchSingleTicker(cleanSym).catch(() => {});
      }
      if (initialType) {
        setType(initialType);
      }
      if (initialPrice) {
        setPrice(String(initialPrice));
      }
      if (initialBroker) {
        setBroker(String(initialBroker));
      }
    }
  }, [editingTransaction, initialSymbol, initialType, initialPrice, initialBroker]);

  const selectedTicker = useMemo(() => {
    if (!symbol) return null;
    const sym = symbol.toUpperCase().trim();
    const cleanSym = sym.replace(/^(NSE|BOM|BSE|NASDAQ|NYSE|INDEX|INDEXNSE|INDEXBOM|INDEXSP|MUTF_IN|MUTF):/i, '');
    return tickers.find((t) => {
      const tSym = (t.Tickers || '').toUpperCase().trim();
      const tClean = tSym.replace(/^(NSE|BOM|BSE|NASDAQ|NYSE|INDEX|INDEXNSE|INDEXBOM|INDEXSP|MUTF_IN|MUTF):/i, '');
      return tSym === sym || tClean === cleanSym;
    });
  }, [symbol, tickers]);

  const [remoteResults, setRemoteResults] = useState<TwelveDataSearchResultItem[]>([]);
  const [isSearchingRemote, setIsSearchingRemote] = useState(false);

  // Master stock map for instant symbol <-> company name matching
  const masterNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of MASTER_STOCKS_LIST) {
      map.set(m.symbol.toUpperCase(), m.name.toLowerCase());
    }
    return map;
  }, []);

  const filteredTickers = useMemo(() => {
    if (!searchQuery || !searchQuery.trim()) return tickers;
    const query = searchQuery.trim().toLowerCase();

    return tickers.filter((t) => {
      const sym = (t.Tickers || '').toLowerCase();
      const name = (t['Company Name'] || '').toLowerCase();
      const rawSym = (t.Tickers || '')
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
  }, [searchQuery, tickers, masterNameMap]);

  // Debounced Twelve Data Remote Search for Add Transaction
  useEffect(() => {
    const cleanQuery = searchQuery.trim();
    if (!showSymbolModal || cleanQuery.length < 2) {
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
        console.warn('[AddTransaction] Remote search error:', err);
      } finally {
        setIsSearchingRemote(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, showSymbolModal]);

  const moneyAccounts = useMoneyStore((state) => state.accounts) || [];

  const POPULAR_BROKERS = useMemo(
    () => [
      'Zerodha',
      'Groww',
      'Angel One',
      'Upstox',
      'ICICI Direct',
      'HDFC Sky',
      'Dhan',
      'Kotak Securities',
      'Motilal Oswal',
      'Paytm Money',
      'INDmoney',
      '5paisa',
      'Interactive Brokers',
    ],
    []
  );

  const existingBrokers = useMemo(() => {
    const list: string[] = [];
    // 1. Existing portfolio transaction brokers
    transactions.forEach((t) => {
      if (t.broker && t.broker.trim() && !list.includes(t.broker.trim())) {
        list.push(t.broker.trim());
      }
    });
    // 2. Investment accounts from Money Manager
    moneyAccounts.forEach((acc) => {
      if (acc.linkedBroker && acc.linkedBroker.trim() && !list.includes(acc.linkedBroker.trim())) {
        list.push(acc.linkedBroker.trim());
      }
      if (acc.institution && acc.institution.trim() && !list.includes(acc.institution.trim())) {
        list.push(acc.institution.trim());
      }
      if (acc.type === 'investment' && acc.name && !list.includes(acc.name.trim())) {
        list.push(acc.name.trim());
      }
    });
    // 3. Add popular brokers
    POPULAR_BROKERS.forEach((b) => {
      if (!list.includes(b)) {
        list.push(b);
      }
    });
    return list;
  }, [transactions, moneyAccounts, POPULAR_BROKERS]);

  const handleSave = () => {
    const q = parseFloat(quantity);
    const p = parseIndianAmount(price);
    if (!symbol || isNaN(q) || q <= 0 || isNaN(p) || p <= 0 || isOverselling) return;

    const transactionData = {
      id: editingTransaction
        ? String(editingTransaction.id)
        : Math.random().toString(36).substring(7),
      symbol: symbol.toUpperCase(),
      quantity: parseFloat(quantity),
      price: parseIndianAmount(price),
      date: date.toISOString(),
      type: type,
      currency: currency.toUpperCase(),
      broker: broker.trim(),
    };

    if (editingTransaction) {
      updateTransaction(String(editingTransaction.id), transactionData);
    } else {
      addTransaction(transactionData);
    }

    router.back();
  };

  const onDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setDate(selectedDate);
    }
  };

  const formatPriceToTwoDecimals = (val: number | string): string => {
    const num = typeof val === 'number' ? val : parseFloat(val);
    if (isNaN(num) || num <= 0) return '';
    return num.toFixed(2);
  };

  const selectTicker = async (item: Ticker) => {
    setSymbol(item.Tickers);
    setShowSymbolModal(false);
    setSearchQuery('');

    // Pre-fill price immediately if current value is present (up to 2 decimal places)
    if (!editingTransaction && item['Current Value'] > 0) {
      setPrice(formatPriceToTwoDecimals(item['Current Value']));
    }

    // Fetch real-time live price from portfolio store
    try {
      const live = await fetchSingleTicker(item.Tickers);
      if (live && live['Current Value'] > 0 && !editingTransaction) {
        setPrice(formatPriceToTwoDecimals(live['Current Value']));
      }
    } catch (err) {
      console.warn('Live quote hydration error on ticker select:', err);
    }
  };

  const selectRemoteTicker = async (item: TwelveDataSearchResultItem) => {
    const formattedSym =
      item.exchange && (item.exchange === 'NSE' || item.exchange === 'BSE')
        ? `${item.symbol}:${item.exchange}`
        : item.symbol;

    setSymbol(formattedSym);
    setShowSymbolModal(false);
    setSearchQuery('');

    // Fetch real-time live price converted to INR from Twelve Data / portfolio store (up to 2 decimal places)
    try {
      const live = await fetchSingleTicker(formattedSym);
      if (live && live['Current Value'] > 0 && !editingTransaction) {
        setPrice(formatPriceToTwoDecimals(live['Current Value']));
      }
    } catch (err) {
      console.warn('Live quote hydration error on remote ticker select:', err);
    }
  };

  return (
    <View
      style={[
        styles.mainContainer,
        {
          backgroundColor: currColors.background,
          paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 52 : 16),
        },
      ]}
    >
      <StatusBar style={colorScheme === 'light' ? 'dark' : 'light'} />
      <View style={[styles.safeArea, { backgroundColor: currColors.background }]}>
        <View
          style={[
            styles.header,
            {
              backgroundColor: currColors.background,
              borderBottomColor: currColors.border,
            },
          ]}
        >
          <TouchableOpacity
            onPress={() => router.back()}
            style={[
              styles.headerIconButton,
              {
                backgroundColor: currColors.cardSecondary,
                borderColor: currColors.border,
              },
            ]}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <X size={18} color={currColors.text} strokeWidth={2.2} />
          </TouchableOpacity>
          <ThemedText type="semiBold" style={[styles.headerTitle, { color: currColors.text }]}>
            {editingTransaction ? 'Edit Transaction' : 'Add Transaction'}
          </ThemedText>
          <TouchableOpacity
            onPress={handleSave}
            style={[
              styles.headerIconButton,
              {
                backgroundColor: '#0A84FF',
                borderColor: '#0A84FF',
              },
            ]}
            activeOpacity={0.8}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Check size={18} color="#FFFFFF" strokeWidth={2.6} />
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
          >
            {/* TYPE SELECTOR */}
            <View style={styles.typeSelectorContainer}>
              <View
                style={[
                  styles.typeSelector,
                  { backgroundColor: currColors.card },
                ]}
              >
                <Pressable
                  style={[
                    styles.typeOption,
                    type === 'BUY' && styles.typeOptionActive,
                  ]}
                  onPress={() => setType('BUY')}
                >
                  <ThemedText
                    style={[
                      styles.typeText,
                      type === 'BUY' && styles.typeTextActive,
                      { color: type === 'BUY' ? '#000' : currColors.text },
                    ]}
                  >
                    Buy
                  </ThemedText>
                </Pressable>
                <Pressable
                  style={[
                    styles.typeOption,
                    type === 'SELL' && styles.typeOptionActiveSell,
                  ]}
                  onPress={() => setType('SELL')}
                >
                  <ThemedText
                    style={[
                      styles.typeText,
                      type === 'SELL' && styles.typeTextActive,
                      { color: type === 'SELL' ? '#000' : currColors.text },
                    ]}
                  >
                    Sell
                  </ThemedText>
                </Pressable>
              </View>
            </View>

            {/* ASSET DETAILS GROUP */}
            <ThemedText
              style={[styles.groupLabel, { color: currColors.textSecondary }]}
            >
              ASSET DETAILS
            </ThemedText>
            <View
              style={[styles.formGroup, { backgroundColor: currColors.card }]}
            >
              <TouchableOpacity
                style={[
                  styles.formRow,
                  styles.formRowFirst,
                  { borderBottomColor: currColors.border },
                ]}
                onPress={() => setShowSymbolModal(true)}
              >
                <ThemedText style={[styles.label, { color: currColors.text }]}>
                  Symbol
                </ThemedText>
                <View style={styles.valueContainer}>
                  <ThemedText
                    style={[
                      styles.valueText,
                      !symbol && styles.placeholderText,
                      {
                        color: symbol
                          ? currColors.text
                          : currColors.textSecondary,
                      },
                    ]}
                  >
                    {symbol || 'Select'}
                  </ThemedText>
                  <ChevronRight
                    size={16}
                    color={currColors.border}
                    style={{ marginLeft: 4 }}
                  />
                </View>
              </TouchableOpacity>

              {selectedTicker && (
                <View
                  style={[
                    styles.assetSummaryRow,
                    { borderBottomColor: currColors.border, backgroundColor: currColors.cardSecondary },
                  ]}
                >
                  {selectedTicker.Logo ? (
                    <View style={styles.assetSummaryLogoContainer}>
                      <Image
                        source={{ uri: selectedTicker.Logo }}
                        style={styles.assetSummaryLogo}
                        resizeMode="contain"
                      />
                    </View>
                  ) : (
                    <View
                      style={[
                        styles.assetSummaryLogoPlaceholder,
                        { backgroundColor: currColors.border },
                      ]}
                    >
                      <ThemedText
                        style={[styles.logoLetterSmall, { color: currColors.text }]}
                      >
                        {selectedTicker.Tickers[0]}
                      </ThemedText>
                    </View>
                  )}
                  <View style={styles.assetSummaryInfo}>
                    <ThemedText
                      style={[styles.assetCompanyName, { color: currColors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {selectedTicker['Company Name']}
                    </ThemedText>
                    <ThemedText style={[styles.assetTypeTag, { color: currColors.tint }]}>
                      {selectedTicker['Asset Type'] || 'Stock'} • {selectedTicker.Sector || 'Market'}
                    </ThemedText>
                  </View>
                </View>
              )}

              <View
                style={[
                  styles.formRow,
                  { borderBottomColor: currColors.border },
                ]}
              >
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <ThemedText style={[styles.label, { color: currColors.text }]}>
                    Quantity
                  </ThemedText>
                  {type === 'SELL' && (
                    <TouchableOpacity
                      onPress={() => {
                        if (currentSymbolHolding > 0) {
                          setQuantity(String(currentSymbolHolding));
                        }
                      }}
                      activeOpacity={0.7}
                      style={{ marginTop: 2 }}
                    >
                      <ThemedText
                        style={[
                          styles.availableLabel,
                          {
                            color: isOverselling ? '#FF453A' : currColors.tint,
                            fontWeight: '600',
                          },
                        ]}
                      >
                        Available: {currentSymbolHolding} (Tap to Sell All)
                      </ThemedText>
                    </TouchableOpacity>
                  )}
                </View>
                <TextInput
                  style={[
                    styles.input,
                    { color: isOverselling ? '#FF453A' : currColors.text },
                  ]}
                  placeholder="0"
                  placeholderTextColor={currColors.textSecondary}
                  value={quantity}
                  onChangeText={setQuantity}
                  keyboardType="decimal-pad"
                  textAlign="right"
                />
              </View>

              <View style={[styles.formRow, styles.formRowLast]}>
                <ThemedText style={[styles.label, { color: currColors.text }]}>
                  Price
                </ThemedText>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    flex: 1,
                    justifyContent: 'flex-end',
                  }}
                >
                  <TextInput
                    style={[styles.input, { color: currColors.text }]}
                    placeholder={showCurrencySymbol ? '₹ 0.00' : '0.00'}
                    placeholderTextColor={currColors.textSecondary}
                    value={
                      price ? (showCurrencySymbol ? `₹ ${formatIndianAmount(price)}` : formatIndianAmount(price)) : ''
                    }
                    onChangeText={(text) => {
                      const clean = text.replace(/[^0-9.]/g, '');
                      const parts = clean.split('.');
                      if (parts.length > 2) return;
                      if (parts.length === 2 && parts[1].length > 2) {
                        setPrice(`${parts[0]}.${parts[1].slice(0, 2)}`);
                      } else {
                        setPrice(clean);
                      }
                    }}
                    keyboardType="decimal-pad"
                    textAlign="right"
                  />
                </View>
              </View>

              {/* LIVE TOTAL VALUE */}
              {!isNaN(parseIndianAmount(price)) && !isNaN(parseFloat(quantity)) && parseIndianAmount(price) > 0 && parseFloat(quantity) > 0 && (
                <View
                  style={[
                    styles.formRow,
                    { borderTopWidth: 0.5, borderTopColor: currColors.border, minHeight: 40 },
                  ]}
                >
                  <ThemedText style={[styles.totalLabel, { color: currColors.textSecondary }]}>
                    ESTIMATED TOTAL
                  </ThemedText>
                  <ThemedText style={[styles.totalValue, { color: currColors.tint, fontWeight: '700' }]}>
                    {showCurrencySymbol ? '₹' : ''}
                    {(parseIndianAmount(price) * parseFloat(quantity)).toLocaleString('en-IN', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </ThemedText>
                </View>
              )}
            </View>

            {/* TRANSACTION DETAILS GROUP */}
            <ThemedText
              style={[styles.groupLabel, { color: currColors.textSecondary }]}
            >
              TRANSACTION DETAILS
            </ThemedText>
            <View
              style={[styles.formGroup, { backgroundColor: currColors.card }]}
            >
              <View
                style={[
                  styles.formRow,
                  styles.formRowFirst,
                  { borderBottomColor: currColors.border },
                ]}
              >
                <ThemedText style={[styles.label, { color: currColors.text }]}>
                  Date
                </ThemedText>
                <View style={{ flex: 1 }}>
                  {Platform.OS === 'ios' ? (
                    <View style={{ alignItems: 'flex-end' }}>
                      <DateTimePicker
                        value={date}
                        mode="date"
                        display="compact"
                        onChange={onDateChange}
                        maximumDate={new Date()}
                        themeVariant={
                          colorScheme === 'light' ? 'light' : 'dark'
                        }
                        style={{ width: 120 }}
                      />
                    </View>
                  ) : (
                    <Pressable
                      onPress={() => setShowDatePicker(true)}
                      style={{ alignItems: 'flex-end' }}
                    >
                      <ThemedText
                        style={[styles.valueText, { color: currColors.text }]}
                      >
                        {date.toLocaleDateString()}
                      </ThemedText>
                    </Pressable>
                  )}
                </View>
              </View>
              {Platform.OS !== 'ios' && showDatePicker && (
                <DateTimePicker
                  value={date}
                  mode="date"
                  display="default"
                  onChange={onDateChange}
                  maximumDate={new Date()}
                />
              )}

              <TouchableOpacity
                style={[styles.formRow, styles.formRowLast]}
                onPress={() => {
                  setSearchQuery('');
                  setShowBrokerModal(true);
                }}
              >
                <ThemedText style={[styles.label, { color: currColors.text }]}>
                  Broker
                </ThemedText>
                <View style={styles.valueContainer}>
                  <ThemedText
                    style={[
                      styles.valueText,
                      !broker && styles.placeholderText,
                      {
                        color: broker
                          ? currColors.text
                          : currColors.textSecondary,
                      },
                    ]}
                  >
                    {broker || 'Optional'}
                  </ThemedText>
                  <ChevronRight
                    size={16}
                    color={currColors.border}
                    style={{ marginLeft: 4 }}
                  />
                </View>
              </TouchableOpacity>
            </View>

            {/* QUICK BROKER CHIPS */}
            {existingBrokers.length > 0 && (
              <View style={styles.chipsContainer}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {existingBrokers.map((b) => (
                    <TouchableOpacity
                      key={b}
                      onPress={() => setBroker(b)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: broker === b ? currColors.tint : currColors.card,
                          borderColor: currColors.border,
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                        },
                      ]}
                    >
                      <BankLogo logo={resolveBrokerBrandLogo(b, moneyAccounts) || b} size={18} />
                      <ThemedText
                        style={[
                          styles.chipText,
                          { color: broker === b ? (colorScheme === 'dark' ? '#000' : '#FFF') : currColors.text },
                        ]}
                      >
                        {b}
                      </ThemedText>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>

      {/* FULL PAGE SYMBOL SELECTION MODAL */}
      <Modal
        visible={showSymbolModal}
        animationType="slide"
        presentationStyle="fullScreen"
        statusBarTranslucent={true}
        onRequestClose={() => setShowSymbolModal(false)}
      >
        <View
          style={[
            styles.modalContainer,
            { backgroundColor: currColors.background },
          ]}
        >
          <View
            style={[
              styles.modalHeader,
              {
                backgroundColor: currColors.background,
                borderBottomColor: currColors.border,
                paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 56 : 24),
              },
            ]}
          >
            <TouchableOpacity
              onPress={() => setShowSymbolModal(false)}
              style={styles.cancelButton}
              activeOpacity={0.7}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <ThemedText style={[styles.headerButtonText, { color: currColors.textSecondary, fontFamily: 'Outfit_500Medium' }]}>
                Cancel
              </ThemedText>
            </TouchableOpacity>

            <ThemedText type="semiBold" style={[styles.headerTitle, { color: currColors.text }]}>
              Select Asset
            </ThemedText>

            <View style={{ width: 50 }} />
          </View>

          <View
            style={[
              styles.searchBarContainer,
              { backgroundColor: currColors.card, borderColor: currColors.border },
            ]}
          >
            <Search size={18} color={currColors.textSecondary} />
            <TextInput
              style={[styles.searchInput, { color: currColors.text }]}
              placeholder="Search ticker, company, ETF or Mutual Fund"
              placeholderTextColor={currColors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={16} color={currColors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          <FlatList
            data={filteredTickers}
            accessibilityLabel="tickers-list"
            keyExtractor={(item) => item.Tickers}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item }) => {
              const holdingQty = holdingsMap.get(item.Tickers.toUpperCase()) || 0;
              const hasPrice = (item['Current Value'] || 0) > 0;
              return (
                <TouchableOpacity
                  style={[
                    styles.tickerItem,
                    { borderBottomColor: currColors.border },
                  ]}
                  onPress={() => selectTicker(item)}
                >
                  <View style={styles.tickerLeft}>
                    {item.Logo ? (
                      <View style={styles.modalLogoContainer}>
                        <Image
                          source={{ uri: item.Logo }}
                          style={styles.modalLogo}
                          resizeMode="contain"
                        />
                      </View>
                    ) : (
                      <View
                        style={[
                          styles.modalLogoPlaceholder,
                          { backgroundColor: currColors.cardSecondary },
                        ]}
                      >
                        <ThemedText
                          style={[styles.logoLetter, { color: currColors.text }]}
                        >
                          {item.Tickers[0]}
                        </ThemedText>
                      </View>
                    )}
                    <View style={styles.tickerNames}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <ThemedText
                          style={[styles.tickerSymbol, { color: currColors.text }]}
                        >
                          {item.Tickers}
                        </ThemedText>
                        {item['Asset Type'] && item['Asset Type'] !== 'Equity' && (
                          <View
                            style={{
                              backgroundColor: currColors.cardSecondary,
                              paddingHorizontal: 6,
                              paddingVertical: 2,
                              borderRadius: 4,
                              marginLeft: 6,
                            }}
                          >
                            <ThemedText
                              style={{
                                fontSize: 10,
                                fontWeight: '600',
                                color: currColors.tint,
                              }}
                            >
                              {item['Asset Type']}
                            </ThemedText>
                          </View>
                        )}
                        {holdingQty > 0 && (
                          <View
                            style={[
                              styles.holdingBadge,
                              { backgroundColor: currColors.cardSecondary },
                            ]}
                          >
                            <ThemedText
                              style={[
                                styles.holdingBadgeText,
                                { color: currColors.textSecondary },
                              ]}
                            >
                              Holding: {holdingQty}
                            </ThemedText>
                          </View>
                        )}
                      </View>
                      <ThemedText
                        style={[
                          styles.companyNameList,
                          { color: currColors.textSecondary },
                        ]}
                        numberOfLines={1}
                      >
                        {item['Company Name']}
                      </ThemedText>
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    {hasPrice ? (
                      <ThemedText
                        style={[styles.tickerPrice, { color: currColors.text }]}
                      >
                        {showCurrencySymbol ? '₹' : ''}
                        {item['Current Value'].toLocaleString('en-IN', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </ThemedText>
                    ) : (
                      <View
                        style={{
                          backgroundColor: currColors.cardSecondary,
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: 6,
                        }}
                      >
                        <ThemedText
                          style={{
                            color: currColors.tint,
                            fontSize: 11,
                            fontWeight: '600',
                          }}
                        >
                          Live Quote
                        </ThemedText>
                      </View>
                    )}
                    {symbol.toUpperCase() === item.Tickers.toUpperCase() && (
                      <Check
                        size={16}
                        color={currColors.tint}
                        style={{ marginTop: 4 }}
                      />
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
            ListEmptyComponent={() => (
              <View style={{ padding: 32, alignItems: 'center' }}>
                {isSearchingRemote ? (
                  <>
                    <ActivityIndicator size="large" color={currColors.tint} style={{ marginBottom: 12 }} />
                    <ThemedText style={{ color: currColors.textSecondary, fontSize: 13.5, textAlign: 'center' }}>
                      Searching Twelve Data global stocks...
                    </ThemedText>
                  </>
                ) : remoteResults.length > 0 ? null : (
                  <>
                    <ThemedText style={{ color: currColors.textSecondary, marginBottom: 16, textAlign: 'center', fontSize: 13.5 }}>
                      {searchQuery ? `No local tickers match "${searchQuery}".` : 'Search for a stock ticker (e.g. TCS, RELIANCE, SPOT, AAPL)'}
                    </ThemedText>
                    {searchQuery.trim().length > 0 && (
                      <TouchableOpacity
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          backgroundColor: currColors.tint,
                          paddingHorizontal: 20,
                          paddingVertical: 12,
                          borderRadius: 12,
                          gap: 8,
                        }}
                        onPress={() => {
                          const cleanSym = searchQuery.trim().toUpperCase();
                          setSymbol(cleanSym);
                          setShowSymbolModal(false);
                          setSearchQuery('');
                          fetchSingleTicker(cleanSym).then((live) => {
                            if (live && live['Current Value'] > 0 && !editingTransaction) {
                              setPrice(formatPriceToTwoDecimals(live['Current Value']));
                            }
                          });
                        }}
                      >
                        <Search size={16} color={colorScheme === 'dark' ? '#000' : '#FFF'} />
                        <ThemedText style={{ color: colorScheme === 'dark' ? '#000' : '#FFF', fontWeight: '600' }}>
                          Use "{searchQuery.trim().toUpperCase()}"
                        </ThemedText>
                      </TouchableOpacity>
                    )}
                  </>
                )}
              </View>
            )}
            ListFooterComponent={
              searchQuery && searchQuery.trim().length >= 2 ? (
                <View style={{ marginTop: 16, paddingBottom: 24 }}>
                  {(remoteResults.length > 0 || isSearchingRemote) && (
                    <View
                      style={[
                        styles.sectionHeader,
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          marginBottom: 8,
                          paddingHorizontal: 16,
                        },
                      ]}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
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
                        <ActivityIndicator size="small" color={currColors.tint} />
                      )}
                    </View>
                  )}

                  {remoteResults.map((item, index) => {
                    return (
                      <TouchableOpacity
                        key={`${item.symbol}-${item.exchange}-${index}`}
                        style={[
                          styles.tickerItem,
                          { borderBottomColor: currColors.border },
                        ]}
                        onPress={() => selectRemoteTicker(item)}
                      >
                        <View style={styles.tickerLeft}>
                          <View
                            style={[
                              styles.modalLogoPlaceholder,
                              { backgroundColor: currColors.cardSecondary },
                            ]}
                          >
                            <ThemedText
                              style={[styles.logoLetter, { color: currColors.text }]}
                            >
                              {item.instrument_name?.[0] || item.symbol[0]}
                            </ThemedText>
                          </View>
                          <View style={styles.tickerNames}>
                            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                              <ThemedText
                                style={[styles.tickerSymbol, { color: currColors.text }]}
                              >
                                {item.symbol}
                              </ThemedText>
                              {item.exchange ? (
                                <View
                                  style={{
                                    backgroundColor: currColors.cardSecondary,
                                    paddingHorizontal: 6,
                                    paddingVertical: 2,
                                    borderRadius: 4,
                                    marginLeft: 6,
                                  }}
                                >
                                  <ThemedText
                                    style={{
                                      fontSize: 10,
                                      fontWeight: '600',
                                      color: currColors.tint,
                                    }}
                                  >
                                    {item.exchange}
                                  </ThemedText>
                                </View>
                              ) : null}
                              {item.country ? (
                                <ThemedText
                                  style={{
                                    fontSize: 11,
                                    color: currColors.textSecondary,
                                    marginLeft: 6,
                                  }}
                                >
                                  • {item.country}
                                </ThemedText>
                              ) : null}
                            </View>
                            <ThemedText
                              style={[
                                styles.companyNameList,
                                { color: currColors.textSecondary },
                              ]}
                              numberOfLines={1}
                            >
                              {item.instrument_name}
                            </ThemedText>
                          </View>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <View
                            style={{
                              backgroundColor: currColors.cardSecondary,
                              paddingHorizontal: 8,
                              paddingVertical: 3,
                              borderRadius: 6,
                            }}
                          >
                            <ThemedText
                              style={{
                                color: currColors.tint,
                                fontSize: 11,
                                fontWeight: '600',
                              }}
                            >
                              Select & Quote
                            </ThemedText>
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : undefined
            }
            contentContainerStyle={styles.tickerList}
          />
        </View>
      </Modal>

      {/* FULL PAGE BROKER SELECTION MODAL */}
      <Modal
        visible={showBrokerModal}
        animationType="slide"
        presentationStyle="fullScreen"
        statusBarTranslucent={true}
        onRequestClose={() => setShowBrokerModal(false)}
      >
        <View
          style={[
            styles.modalContainer,
            { backgroundColor: currColors.background },
          ]}
        >
          <View
            style={[
              styles.modalHeader,
              {
                backgroundColor: currColors.background,
                borderBottomColor: currColors.border,
                paddingTop: Math.max(insets.top, Platform.OS === 'ios' ? 56 : 24),
              },
            ]}
          >
            <TouchableOpacity
              onPress={() => setShowBrokerModal(false)}
              style={styles.cancelButton}
              activeOpacity={0.7}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <ThemedText style={[styles.headerButtonText, { color: currColors.textSecondary, fontFamily: 'Outfit_500Medium' }]}>
                Cancel
              </ThemedText>
            </TouchableOpacity>

            <ThemedText type="semiBold" style={[styles.headerTitle, { color: currColors.text }]}>
              Select Broker
            </ThemedText>

            <View style={{ width: 50 }} />
          </View>

          <View
            style={[
              styles.searchBarContainer,
              { backgroundColor: currColors.card, borderColor: currColors.border },
            ]}
          >
            <Search size={18} color={currColors.textSecondary} />
            <TextInput
              style={[styles.searchInput, { color: currColors.text }]}
              placeholder="Search or add new broker"
              placeholderTextColor={currColors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <X size={16} color={currColors.textSecondary} />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView
            contentContainerStyle={styles.tickerList}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            showsHorizontalScrollIndicator={false}
          >
            {/* Option to add new if search query exists */}
            {searchQuery.length > 0 && (
              <TouchableOpacity
                style={[
                  styles.tickerItem,
                  { borderBottomColor: currColors.border },
                ]}
                onPress={() => {
                  setBroker(searchQuery);
                  setShowBrokerModal(false);
                }}
              >
                <ThemedText style={[styles.tickerSymbol, { color: currColors.tint }]}>
                  Use "{searchQuery}"
                </ThemedText>
              </TouchableOpacity>
            )}

            {/* Existing & Suggested Brokers List */}
            {existingBrokers
              .filter((b) =>
                b.toLowerCase().includes(searchQuery.toLowerCase()),
              )
              .map((b) => (
                <TouchableOpacity
                  key={b}
                  style={[
                    styles.tickerItem,
                    { borderBottomColor: currColors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
                  ]}
                  onPress={() => {
                    setBroker(b);
                    setShowBrokerModal(false);
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <BankLogo logo={resolveBrokerBrandLogo(b, moneyAccounts) || b} size={28} />
                    <ThemedText
                      style={[styles.tickerSymbol, { color: currColors.text, fontSize: 16 }]}
                    >
                      {b}
                    </ThemedText>
                  </View>
                  {broker === b && <Check size={18} color={currColors.tint} />}
                </TouchableOpacity>
              ))}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  headerIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    paddingVertical: 8,
    paddingRight: 16,
  },
  saveButton: {
    paddingVertical: 8,
    paddingLeft: 16,
  },
  headerButtonText: {
    color: '#007AFF',
    fontSize: 17,
  },
  saveButtonText: {
    fontWeight: '600',
  },
  scrollContent: {
    paddingTop: 24,
    paddingBottom: 40,
  },
  typeSelectorContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  typeSelector: {
    flexDirection: 'row',
    borderRadius: 8,
    padding: 2,
  },
  typeOption: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6,
  },
  typeOptionActive: {
    backgroundColor: '#30D158', // iOS Green
  },
  typeOptionActiveSell: {
    backgroundColor: '#FF453A', // iOS Red
  },
  typeText: {
    fontSize: 14,
    fontWeight: '600',
  },
  typeTextActive: {
    color: '#000', // Black text on colored background
  },
  groupLabel: {
    fontSize: 12,
    marginLeft: 16,
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  formGroup: {
    borderRadius: 12,
    marginHorizontal: 16,
    marginBottom: 16,
    overflow: 'hidden',
  },
  formRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 0.5,
    minHeight: 48,
  },
  formRowFirst: {
    // Top border radius handled by group
  },
  formRowLast: {
    borderBottomWidth: 0,
  },
  companyInfoRow: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 0.5,
  },
  label: {
    fontSize: 16,
  },
  valueContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  valueText: {
    fontSize: 16,
  },
  placeholderText: {
    color: '#8E8E93',
  },
  input: {
    flex: 1,
    fontSize: 16,
    padding: 0,
    fontFamily: 'Outfit_400Regular',
  },
  currencyPrefix: {
    fontSize: 16,
    marginRight: 2,
  },
  companyName: {
    fontSize: 13,
  },

  // Modal Styles
  modalContainer: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 0.5,
  },
  modalTitle: {
    fontSize: 17,
    fontFamily: 'Outfit_600SemiBold',
  },
  modalCloseButton: {
    padding: 4,
  },
  searchBarContainer: {
    margin: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 40,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    fontFamily: 'Outfit_400Regular',
  },
  tickerList: {
    paddingBottom: 40,
  },
  tickerItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 0.5,
  },
  tickerSymbol: {
    fontSize: 16,
    fontWeight: '600',
  },
  companyNameList: {
    fontSize: 12,
    marginTop: 2,
  },
  tickerPrice: {
    fontSize: 14,
  },
  availableLabel: {
    fontSize: 12,
    marginTop: 2,
  },
  chipsContainer: {
    marginTop: 8,
    paddingHorizontal: 16,
  },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '500',
  },
  tickerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  modalLogoContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  modalLogo: {
    width: 32,
    height: 32,
  },
  modalLogoPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  logoLetter: {
    fontSize: 18,
    fontWeight: '600',
  },
  tickerNames: {
    flex: 1,
  },
  holdingBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginLeft: 8,
  },
  holdingBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  totalValue: {
    fontSize: 16,
  },
  assetSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 0.5,
  },
  assetSummaryLogoContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  assetSummaryLogo: {
    width: 32,
    height: 32,
  },
  assetSummaryLogoPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  logoLetterSmall: {
    fontSize: 20,
    fontWeight: '700',
  },
  assetSummaryInfo: {
    flex: 1,
    justifyContent: 'center',
  },
  assetCompanyName: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 2,
  },
  assetTypeTag: {
    fontSize: 12,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
});
