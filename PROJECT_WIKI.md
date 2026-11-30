# Gainbase Project Wiki

Welcome to the **Gainbase** Project Wiki. This document serves as the comprehensive, single source of truth for the architecture, file organization, state management, and business logic of the Gainbase iOS portfolio tracking and personal finance application.

---

## 🗺️ Table of Contents

- [1. Overview & Architecture](#1-overview--architecture)
- [2. Directory & File Mapping](#2-directory--file-mapping)
- [3. Application Modes & Flow](#3-application-modes--flow)
- [4. State Management (Zustand Stores)](#4-state-management-zustand-stores)
- [5. Business Logic & Financial Calculations](#5-business-logic--financial-calculations)
- [6. Background Fetch, Cloud Sync & OTA Updates](#6-background-fetch-cloud-sync--ota-updates)
- [7. Maintenance Protocol for AI Agents](#7-maintenance-protocol-for-ai-agents)

---

## 1. Overview & Architecture

**Gainbase** is an iOS & Android application built using **React Native** (0.88.0) and **Expo** (~58.0.19) with the **Expo Router** file-based navigation. It is designed to combine portfolio investment tracking with cash-flow/personal budget management and Over-The-Air (OTA) continuous deployment. 

### High-Level Architecture Diagram
```mermaid
graph TD
    AppRouter["Expo Router (app/)"] -->|Determines active mode| HomeScreen["AppHomeScreen (app/(tabs)/index.tsx)"]
    HomeScreen --> AppSwitcher["AppSwitcher (components/)"]
    
    subgraph Zustand Stores (AsyncStorage Persisted)
        PortfolioStore["usePortfolioStore (store/)"]
        MoneyStore["useMoneyStore (store/)"]
        AppModeStore["useAppModeStore (store/)"]
    end
    
    subgraph Core Features
        InvestmentsMode["Investments Tracker Mode"]
        MoneyMode["Money Manager Mode"]
    end
    
    AppModeStore -->|activeMode: 'investments' | InvestmentsMode
    AppModeStore -->|activeMode: 'money' | MoneyMode
    
    InvestmentsMode -.->|Reads state| PortfolioStore
    MoneyMode -.->|Reads state| MoneyStore
    
    PortfolioStore -->|Calculates XIRR & Projections| FinanceLib["Finance Library (lib/finance.ts)"]
    PortfolioStore -->|Calculates Recommendations| InsightsHook["useInsights (hooks/)"]
    
    subgraph Continuous Deployment
        EASCloud["EAS Update CDN (Expo)"] -->|OTA Bundle Updates| AppUpdate["AppUpdateCard (components/AppUpdateCard.tsx)"]
    end
end
```

---

## 2. Directory & File Mapping

Here is the functional map of the directory tree and key files:

| `app/` | File-based navigation routes & screens. | `_layout.tsx` (Root Stack Config, registers background task, cloud-backup route), `ai-settings.tsx` (Minimalist full-page AI Model & Key Manager studio matching the exact EMIs page design: BackButton header, SVG Ticket Summary Hero Card with side cutout notches and perforated dashed line, compact single-row Gemini Developer Key input with show/hide toggle and free Google AI Studio link, and icon-less interlocking curved ribbon cards stack [`getInterlockingCardPath`] for instantaneous tap-to-select model switching across Gemini 3.5 Flash, 3.5 Flash-Lite, 2.5 Flash, 2.5 Pro, 2.0 Flash, 2.0 Flash-Lite, 1.5 Flash, and 1.5 Pro), `reorder-accounts.tsx` (Minimalist full-page Account Categories & Accounts Reorder studio with dynamic safe top insets, section up/down shifts, and nested account controls), `manage-categories.tsx` (Streamlined full-page Category Management with reorder toggle mode, bottom-right floating hover add category action button [FAB], in-tree bottom sheet drawer overlay for adding and editing categories with cross-platform `KeyboardAvoidingView` [`Platform.OS === 'ios' ? 'padding' : 'height'`], and full-page Choose Icon picker modal), `settings.tsx` (Settings & Preferences screen with Theme selector, Currency symbol toggle, and Over-The-Air `AppUpdateCard`), `analytics.tsx` (Investments analytics dashboard with unboxed direct holdings breakdown, 3D icons across dimensions, Money Manager broker brand logos hydrated for Broker dimension, and multi-mode sorting), `money-analytics.tsx` (Uncluttered cash flow analytics with dynamic monthly/quarterly/yearly period navigator, streamlined 3-tab navigation for `Expense`, `Income`, and `Surplus`, interactive category drill-down routing to filtered transaction logs, category breakdown with 3D category icons and contribution progress bars matching investments analytics, and month-by-month cashflow history), `all-money-transactions.tsx` (Complete personal finance transaction log revamped in the signature Gainbase theme with a clean, uncluttered layout: dynamic safe top padding, BackButton header with active item count badge pill, right filter trigger action, streamlined SVG Ticket-style Summary Hero Card [`getTicketCardPath`, 152px height, `currColors.card` container, `currColors.border` 1px outline] with semicircular notch cutouts and perforated dashed divider line summarizing Net Cash Flow on top and Income & Expenses in two clean rows below matching the dashboard top card [without count clutter], compact segmented capsule type switcher [All, Spent, Income, Transfer], active filter summary chips, connected card groups [`borderRadius: 16, borderCurve: 'continuous'`] for daily date blocks with 3D Category icons, crisp typography-focused amount labels without bulky pill enclosures, floating bottom-right Add action button in Money Teal, and in-tree filter bottom sheet drawer modal), `ai-chat.tsx` (Gainbase AI assistant studio redesigned to match Gainbase signature UI and the EMIs page header architecture: pure pitch-black background [#000000] in dark mode, dynamic safe top header padding [`headerTopPadding = Math.max(insets.top, Platform.OS === 'ios' ? 56 : 32)`], standardized BackButton, clean centered 'Gainbase AI' title, borderless clean header bar, joined top-right Action Capsule pill [`actionCapsule`] housing Clear Chat [`#FF3B30`] and Settings with vertical divider line, clean iOS conversational bubbles [#2C2C2E], minimalist 'How can I help you today?' greeting with small prompt suggestion pills, unified native in-chat action/preview card widgets [`currColors.card`, `currColors.border`, high-contrast action buttons] with clean titles beside 3D icons, active app mode synchronization on CTA press [`setActiveMode('investments')` when opening Portfolio Dashboard; `setActiveMode('money')` when opening Loans or Subscriptions], and elevated floating dock input bar with circular send button), `cloud-backup.tsx` (Native Google OAuth cloud backup & Supabase synchronization hub with ThemedText typography), `index-comparison.tsx` (Benchmark returns), `monthly-analysis.tsx` & `yearly-analysis.tsx` (Month/year performance breakdowns with clean unboxed edge-to-edge line graphs without Y-axis clutter or outer container boxes, multi-colored line segments [green `#34C759` for segments going up, red `#FF3B30` for segments going down, and neutral `#3A3A3C` for flat/zero intervals], individual matching data points, privacy mode masking, and expandable asset breakdowns), `sectors.tsx` (Industry sectors listing with unified high-resolution 3D Category icons, search bar, and BackButton header), `stock-details/[symbol].tsx` (Unified Stock Detail studio with inline action pills `[ ↗ Buy More ]` and `[ ↙ Sell ]` routing with pre-filled ticker/price). |
| `app/(tabs)/` | Tabs layout and navigation index page wrapper. | `_layout.tsx` (Custom Floating Island Pill Dock navigation bar with active capsule highlights, prominent center white `+` action pill, dynamic safe bottom insets across iOS Home indicator and Android 3-button/gesture navigation bars, direct `router.navigate` tab switching with guarded haptics, one-thumb mode toggle [tapping active Tab 1 or long-pressing Tab 1 from any screen toggles between Investments and Money Manager modes with haptic feedback], `options={{ tabBarStyle: { display: 'none' } }}` on `two.tsx` to prevent dock overlap, `freezeOnBlur: false`, and labels across both modes: Portfolio, Insights, Add (+), Explore, Profile in Invest mode; Dashboard, Accounts, Add (+), EMIs, Profile in Money mode), `index.tsx` (Home screen displaying `MoneyDashboard` or `PortfolioSummary` with **Recent Investments** card), `explore.tsx` (Streamlined Stock search & dedicated watchlist view with market indices ribbon, star toggle, asset type filter drawer, hybrid local Supabase store search and Twelve Data debounced global market search with exchange tags & live quote hydration), `insights.tsx` (Investments insights with Lucide search and filter categories), `money-accounts.tsx` (Net worth details & accounts list with credit card utilization warning badges and investment return percentages), `money-loans.tsx` (Loans & EMIs with unified repayment progress meters), `profile.tsx` (Redesigned Profile & Data Hub adhering to Gainbase signature UIUX: tab navigation header without back button, bold 'Profile' title on the left and Support pill button on the right, user profile card with avatar and Edit shortcut, financial summary hero card displaying Investments and Net Worth with privacy masking, signature grouped cards with hairline dividers and soft icon badges across 'DATA & BACKUPS', 'SETTINGS & PREFERENCES', and 'ACTIONS', custom animated ProfileDrawerSheet bottom drawers with in-place backdrop fade-in and smooth cubic-eased translateY slide-up from bottom preventing backdrop sliding glitches and presenting clean full-width action rows for sample download, import, backup, and Excel export, streamlined Edit Profile modal with visible high-contrast CTA and clean inputs, and VersionCheckFooter), `add.tsx` (Center add navigation wrapper routing to mode-specific transaction modals), `two.tsx` (Investments Transaction History sub-screen with Back button, direct `+` button, category filter tabs, broker details, and swipeable/long-press actions). |
| `app/add-*.tsx` | Modals and full-screen flows to add various assets/transactions. | `add-transaction.tsx` (Full-screen BUY/SELL stock transaction studio with dynamic safe top header, full-page Select Symbol asset picker modal with debounced Twelve Data remote global search, one-tap 'Sell All' position liquidation shortcut, and full-page Select Broker modal featuring unified BankLogo brand badges across existing and suggested brokers), `add-money-transaction.tsx` (Full-screen visual 5-column 3D icon category grid, 3-segment capsule selector [Spent/Income/Transfer], full-page Choose Account sheet, and bottom calculator keypad sheet with real-time Indian numbering comma formatting [e.g. `1,24,433`], live math expression evaluation preview, and Save action), `add-loan.tsx` (Unified single-page form studio matching Investments Add Transaction: Cancel/Save top header, grouped card sections for Loan Details with 3D icon auto-prediction and lender name, Amount & Principal with Indian number formatting, Interest & Tenure with rate/tenure quick pills and real-time live amortization summary, Schedule & Auto-Debit linking with compact date picker and AccountPickerModal, and single top-right Save button), `add-budget.tsx` (Full-screen Monthly Budgets Studio with dynamic safe top insets, 3D category icons, haptics, empty search fallback state, and category limit inputs), `add-account.tsx` (Unified single-page form studio matching Investments Add Transaction: Cancel/Save top header, horizontal 3D icon account type selector, grouped card sections for Account Details with smart bank/broker detection, Balances & Limits with live CC utilization meter, Preferences toggle, full-page Bank/Broker/Icon modals, and single top-right Save button), `add-subscription.tsx` (Unified single-page form studio matching Investments Add Transaction: Cancel/Save top header, grouped card sections for Service Details with 3D icon auto-prediction, Billing & Cost with cycle selector pills and live annualized cost projections, Renewal & Payment with compact date picker and AccountPickerModal, and single top-right Save button). |
| `app/*-details/` | Detailed analytical screens. | `stock-details/[symbol].tsx` (Unified Stock Detail studio with dynamic safe area bottom padding, elastic scroll physics, and sticky bottom quick trade [Buy More / Sell] action pills), `account-details/[id].tsx` (Monetary account details revamped into Gainbase signature new theme: dynamic safe top padding [`headerTopPadding = Math.max(insets.top, Platform.OS === 'ios' ? 56 : 32)`], standardized BackButton, title-less header breathing space, joined top-right Action Capsule pill housing Edit and Delete with vertical divider line, clean modern pastel hero card [`borderRadius: 16`, `borderCurve: 'continuous'`, dynamic pastel palette via `getCardPaletteFromItem`, bank brand logo or 3D icon, non-bold 28px balance value, credit utilization 5px progress meter and warning alert badges, live investment capital/return badges for linked brokers, and integrated '[ + Log Transaction ]' and '[ ⇄ Transfer ]' quick action pills], and Modern Date-Grouped Transaction Card System with clean uppercase date headers, borderless connected card containers, unboxed 3D category icons, and clean typography amounts), `loan-details/[id].tsx` (Institutional loan dashboard with unified `<BackButton />`, minimal title-less header breathing space, joined right action capsule pill housing Edit and Delete, clean modern hero card [`borderRadius: 16`, `borderCurve: 'continuous'`, soft pastel palette, circular 3D icon, progress bar, outstanding balance, interest rate, next due, and integrated Log EMI / Prepay action pills], dynamic safe area bottom insets, modern capsule segmented tabs [`Upcoming`, `Paid`], and individual pastel accent cards with month/year date tiles, `NEXT EMI` pill badges, bold Outfit amounts, and progressive loading with full native iOS swipe-back gesture enabled), `prepay-loan/[id].tsx` (Dedicated loan prepayment simulator & action execution studio with multi-strategy comparison and direct payment logging), `budget-details/[id].tsx` (Category spend limits tracking with high-resolution 3D category icons and standard '••••••' privacy masking), `subscription-details/[id].tsx` (Unified subscription dashboard with unified `<BackButton />`, minimal title-less header breathing space, joined right action capsule pill housing Edit and Delete, clean modern hero card [`borderRadius: 16`, `borderCurve: 'continuous'`, soft pastel palette, circular 3D icon, amount, status pill, billing cycle, next renewal, yearly cost, and integrated Log Payment / Cancel action pills], modern capsule segmented tabs [`Upcoming`, `Paid`], and individual pastel accent cards with month/day date tiles, `NEXT RENEWAL` badges, and completed cycle indicators with full native iOS swipe-back gesture enabled), `sector-details/[sector].tsx` (Industry sector allocation details with prominent 3D Category icons), `analytics-details/[type]/[value].tsx` (Multi-dimensional queries with 3D Category icons and BankLogo broker branding). |
| `components/` | Reusable presentation UI elements. | `ExpandedFolderContainer.tsx` (Seamless container transform component with transparent `Modal`, animated backdrop dimming, and Reanimated morph physics that expands a card from its measured viewport bounds `[x, y, width, height]` to full-screen folder dossier and collapses back smoothly upon close), `FolderDetailsCard.tsx` (Reusable SVG folder dossier hero card with dynamic `onLayout` auto-measurement, top-right folder tab housing 3D icons and badges, pastel styling matching the tapped card, and animated 3D folder flap opening spring physics), `AppUpdateCard.tsx` (Over-The-Air OTA update card with live check, progress indicator, download state, and instant app restart), `BackButton.tsx` (Unified 38x38 circular navigation back button with subtle border and hitSlop), `Category3DIcon.tsx` (High-resolution 3D rendered category icons with offline fallback vector support), `CategoryIcon.tsx` (Lucide-based vector category icons), `MoneyDashboard.tsx`, `ActivityCalendar.tsx`, `MoneyActivityCalendar.tsx`, `ForecastCard.tsx`, `InsightsSummaryCard.tsx`, `TopMovers.tsx`, `ShareableCard.tsx`, `AppSwitcher.tsx` (Top header mode switcher in the unified native theme: `currColors.cardSecondary` active chip container with subtle accent icons, `currColors.card` inactive background, clean borders, high-contrast typography, and smooth navigation synchronization), `GeminiAiButton.tsx` (Unified circular launcher with `currColors.cardSecondary` background, gentle breathing pulse, micro-rotation, and vibrant Gemini AI signature spectrum star gradient for Gemini AI Chat). |
| `constants/` | Constant configurations (colors, APIs, dimensions). | `Colors.ts` (light/dark themes), `folderTheme.ts` (Shared folder color palettes, dynamic HSL-to-hex pastel generator, icon keyword matchers, and SVG path generators for interlocking ribbon cards, ticket hero cards, and folder details dossier cards), `Category3DIcons.ts` (Comprehensive 3D icons catalog with expanded streaming, music, gaming, tech, and subscription icons [Target, Rocket, Star, Crown, Shield, Fire, Coin, Investments], fuzzy keyword matcher `findBest3DIconForText`, and auto-suggestions), `Api.ts` (API configuration endpoints). |
| `hooks/` | Business-logic custom hooks. | `useInsights.ts` (investment flags: buy, sell/hold, observe). |
| `lib/` | Core business logic, mathematical engines, parsers, and financial algorithms. | `finance.ts` (Next loan due date calculation, cycle advancement/step-back, `getEffectiveSubscriptionNextPaymentDate` reconciling `nextPaymentDate` against `subscriptionPayments`, and `getEffectiveLoanOutstanding` reconciling loan principal against logged `emiPayments` principal portions), `xirr.ts` (Bisection/Newton-Raphson XIRR calculator), `analyticsHelper.ts` (Aggregation & benchmarking engine), `taxCalculator.ts` (Capital gains tax engine), `geminiHelper.ts` (Gemini API bridge & system prompts), `csvImporter.ts` (Tradebook CSV ingestion engine). |
| `store/` | Zustand state management with storage persistence. | `usePortfolioStore.ts`, `useMoneyStore.ts`, `useAppModeStore.ts`, `useAiStore.ts` (Gemini chat messages with `ChatAction` ledger commands and AI stock insights). |
| `tasks/` | Background automation tasks. | `backgroundFetch.ts` (registers periodic data backup jobs). |
| `types/` | TypeScript interface definitions. | `index.ts` (portfolio types), `money.ts` (money manager types). |
| `utils/` | Utility helpers & sync engine. | `formatters.ts` (Universal Indian numbering system `en-IN` amount formatting, live input comma masking, calculator expression parsing, and currency helpers), `syncEngine.ts` (Two-way incremental sync between local store and Supabase). |
| `services/` | Peripheral external service adapters. | `MarketDataSyncService.ts` (Batches and synchronizes live Twelve Data market prices, 52W range, and logos into Supabase `public.tickers`), `TwelveDataService.ts` (Twelve Data Market Data API client providing live quotes, 52-week metrics, real-time USD/INR Forex exchange rates, `normalizeTickerKey` prefix/suffix stripper, and logo resolution), `DataExportService.ts` (exports/imports transactions backup), `logoService.ts` (Official high-res company vector logos, sector normalizer, and stock utilities). |

---

## 3. Application Modes & Flow

Gainbase has two distinct user modes configured in `useAppModeStore` and switched via `AppSwitcher`:

### A. Investments Tracker Mode
*   **Default View**: Displays total portfolio value, invested amount, total return percentage/PnL, day return percentage/PnL, XIRR, and privacy mode visibility toggle (standard `'••••••'` masking). Includes a **Recent Investments** section displaying the latest 3 transactions with company logos/initials, Buy/Sell indicators, broker tags, and a "View All" button leading to the full transaction log. Features an **Activity Calendar** and a unified **Trend Analysis Card** merging Monthly and Yearly trends via a sleek segmented pill switcher (`[ Monthly Trend | Yearly Trend ]`), compact growth badges, expandable asset allocation breakdown, and contextual view-more action buttons routing directly to `/monthly-analysis` or `/yearly-analysis`.
*   **Holdings Breakdown**: Horizontal allocation pie charts by sector, company name, asset type, or broker (grouping unassigned broker holdings under **"Unassigned"**). Multi-mode sorting and display filters for **Current (Invested)**, **Returns (%)**, **XIRR (%)**, and **Contribution (Current)** with ascending/descending toggles.
*   **Detail Screens**: 
    *   `stock-details/[symbol]`: Real-time and historical transactions for a stock ticker, current/yesterday close price, gains.
    *   `insights`: Institutional-grade AI stock portfolio strategist utilizing Google Notes minimal card UI: prominent title, clean unboxed note body, and bottom tag chips for Ticker, Signal Badge, and Metric Value.
    *   `forecast-details`: Custom portfolio forecasting (projections) adjusting years, SIP amount, step-up percentage, and inflation adjustments.
    *   `index-comparison`: Compares portfolio returns against indexes (e.g., Nifty 50, S&P 500).

### B. Money Manager Mode
*   **Unified iOS Design System**: All Money Manager screens and configuration modals adhere strictly to the high-end iOS grouped form, card, and typography system established in the Investments Tracker. Hero values use clean regular weights (`fontSize: 24, fontWeight: '400'`, matching the Investments Portfolio card rather than heavy bold weights), row values use `fontSize: 14, fontWeight: '400'`, uppercase section titles use `fontSize: 10, fontWeight: '700', letterSpacing: 1`, icon buttons use `38x38 borderRadius: 19`, and dividers use `marginBottom: 16`. Modals use clean `Cancel` (left, textSecondary) / `Save` (right, mode accent) header actions, centered titles, segmented pill switchers, and grouped card containers (`borderRadius: 16` or `12`, border dividers, right-aligned values with chevron indicators, and searchable sheet modals). Progress bars follow the unified design token system: 5px height for compact rows and 8px height for hero cards with `currColors.cardSecondary` track background.
*   **Default View (`MoneyDashboard`)**: Follows the sleek, cohesive native dark/light theme (`currColors.card`, `currColors.border`, `currColors.text`, and `currColors.textSecondary`) eliminating forced pastel color blocks across all dashboard cards for seamless consistency with the Investments Tracker and Accounts tabs:
    *   **SVG Ticket-Style Hero Card (`getTicketCardPath`)**: Cohesive card container (`currColors.card` background, `currColors.border` 1px outline, `currColors.text` primary typography, `currColors.textSecondary` subtitle typography) with left & right semicircular notch cutouts and a softened perforated dashed divider line.
        *   **Top Ticket Section**: Displays `TOTAL NET WORTH`, non-bold value typography (`Outfit_400Regular`, 24px), and quick circular action buttons for Privacy Mode (`Eye`/`EyeOff`) and Money Analytics (`PieChart`).
        *   **Bottom Ticket Section**: Preserves all 7 original stat rows directly inside the card: `This month income`, `This month expenses`, `Monthly EMIs`, `Monthly Subscriptions`, `Savings rate`, `Daily Burn Rate`, and `Avg Daily Earning`, with dynamic height measurement (`setHeroCardHeight`) ensuring crisp SVG path rendering.
    *   **Upcoming Bills Carousel**: Horizontal scroll of due subscriptions and loan EMIs rendered in clean native cards (`currColors.card`, `currColors.border`, `borderRadius: 16`), with 3D icons, circular progress gauges for EMIs, privacy-masked or formatted amounts, and relative due day indicators.
    *   **Recent Transactions**: Rendered inside a **Single Symmetrical Unified Card Container** (`borderRadius: 16`, `currColors.card`, `currColors.border`, `overflow: 'hidden'`). Inside the card, the top header houses `RECENT TRANSACTIONS`, a count badge pill (`currColors.cardSecondary`), and a circular chevron shortcut leading to the full transaction ledger. Each transaction item is rendered as a clean row with hairline dividers, high-resolution 3D category icon (`Category3DIcon`, size 36), title (`Outfit_600SemiBold`), relative date subtitle (`• Today`, `• Yesterday`) and account name (`Outfit_400Regular`), and clean typography-focused amounts on the right (`Outfit_600SemiBold`, 15px, with `+₹` in green, `-₹` in red, `₹` in blue).
    *   **Cashflow Calendar ([components/MoneyActivityCalendar.tsx](file:///Users/akashsharma/Documents/Gainbase/components/MoneyActivityCalendar.tsx))**: Styled as a clean, rounded rectangular card (`borderRadius: 16`, `currColors.card`, `currColors.border` 1px outline) matching the unified dark/light theme. Features a minimal uppercase header `CASHFLOW CALENDAR`, bold primary month header (`currColors.text`, `Outfit_700Bold`, 16px), high-contrast neutral slate week day headers (`#9CA3AF` in dark / `#4B5563` in light, `Outfit_600SemiBold`), aligned 36px day column grid matching the cell width, and dynamic month & year navigation displaying daily income (`+`, `#34C759`) and expense (`-`, `#FF3B30`) totals.
*   **Accounts Tab (`money-accounts`), Account Details (`account-details/[id]`) & Reordering (`reorder-accounts`)**: Revamped in the unified native Gainbase theme: a streamlined SVG Ticket-Style Hero Card (`getTicketCardPath`, 152px height, `currColors.card`, `currColors.border` 1px outline) with side notch cutouts, perforated dashed divider line, Total Net Worth on top (`Outfit_400Regular`, 24px) with Privacy and Analytics shortcuts, and balanced Total Assets (`+`, `#34C759`) and Liabilities (`-`, `#FF3B30`) rows below. Header features active account count badge pill in `currColors.cardSecondary` beside the title. Grouped account categories feature uppercase group headers with count badge pills (`currColors.cardSecondary`), total balance summaries, and borderless connected card containers (`borderRadius: 16`, `borderCurve: 'continuous'`, `backgroundColor: currColors.card`, soft natural elevation) with subtle hairline dividers (`StyleSheet.hairlineWidth`, `currColors.border`). **Minimal Card Architecture**: To avoid visual clutter and overwhelming bright color blocks, the account list adopts a minimal, calm aesthetic: each row uses a clean transparent background on the container card, left-aligned 3D icon (`Category3DIcon`, 32px) or clean bank brand logo (`BankLogo`, 24px, rendered seamlessly without extra white circle wrappers), account title (`Outfit_600SemiBold`, 15px, `currColors.text`) with metadata-only subtitle (`Outfit_400Regular`, 12px, `currColors.textSecondary` with comprehensive cross-category deduplication preventing redundant repetitions across Investment Accounts, Accounts Payable, Accounts Receivable, Emergency Fund, Banks, and Credit Cards, completely eliminating redundant 'Excluded' labels), and prominent right-aligned balance amounts (`Outfit_600SemiBold`, 16px, `currColors.text`) with secondary metrics. Credit cards feature a clean minimal 5px utilization progress bar tracking utilization percentage, available credit, and limit once without duplicate percentage tags in the header row. Floating bottom-right action button (`styles.floatingAddBtn`, 52x52) in Money Teal (`currColors.tintMoney`) hovering seamlessly above the navigation dock bar, and dedicated minimal full-page **Reorder Accounts** screen (`app/reorder-accounts.tsx`) supporting section up/down shifts and nested account reordering. **Account Details Screen (`app/account-details/[id].tsx`)**: Revamped into the unified native theme featuring dynamic safe top padding, standardized BackButton, title-less header breathing space, joined top-right Action Capsule pill housing Edit and Delete with vertical divider line, clean modern hero card (`borderRadius: 16`, `borderCurve: 'continuous'`, `currColors.card`, `currColors.border`, bank brand logo or 3D icon rendered seamlessly without background circle wrappers, intelligent subtitle deduplication preventing repeated bank/institution, broker, and category names across all account types with redundant 'Excluded' badges completely removed, non-bold 28px balance value, credit utilization 5px progress meter and warning alert badges, and live investment capital/return badges for linked brokers), and the Modern Date-Grouped Transaction Card System with clean uppercase date headers, borderless connected card containers, unboxed 3D category icons, and clean typography-focused amounts.
    *   **Add / Edit Account Form Studio (`app/add-account.tsx`)**: Unified single-page form studio matching the Investments Add Transaction design system (`add-transaction.tsx`), eliminating multi-step journey friction:
        *   **Header**: Clean circular `X` dismissal button on the left, centered title, and circular `Check` confirmation button on the right in `currColors.tintMoney`.
        *   **Account Type Selector**: Horizontal scrolling pill bar featuring 3D category icons and titles across all 7 account types (`Savings / Bank`, `Credit Card`, `Cash & Wallet`, `Investment`, `Emergency Fund`, `Receivable`, `Payable`) with real-time haptics.
        *   **Account Details Group**: Card container with clickable BankLogo / 3D Icon button (auto-detects bank brands and brokers as user types or opens full-page modals), Account Name input, context-aware selector row (Bank/Institution modal for banks/cards/FDs, Linked Broker modal with portfolio integration for investments, or 3D Avatar modal for wallets/peers), and optional Last 4 Digits / Account Number.
        *   **Balance & Limits Group**: For credit cards, provides Current Outstanding due and Total Credit Limit with real-time utilization progress bar and status rating (Healthy/Moderate/High); for standard accounts, provides clean Starting Balance (or Amount Owed/Lent) input with currency prefix and Indian amount formatting without suggestion chips.
        *   **Preferences Group**: 'Include in Net Worth' switch toggle contributing balance to aggregated net worth. Clean layout exactly matching `add-transaction.tsx` with single top-right `Check` icon action.
*   **Manage Categories (`manage-categories`)**: Minimal full-page Category Management studio with native **drag-and-drop reordering** (`react-native-draggable-flatlist` with `GripVertical` drag handles, interactive scale elevation, position indicators, and haptic feedback), inline category creation/editing, and a full-page **Choose Icon** modal (`presentationStyle="fullScreen"`) matching the unified app standard.
*   **Cash Flow & Add Transaction**: Modern Visual Add Transaction experience (`add-money-transaction.tsx`): circular top navigation buttons (`✕` close, `(?)` quick tips), floating segmented capsule selector (`Spent`, `Income`, `Transfer`), 5-column visual category grid with purple/teal active selection outline and manage shortcut, full-page `Choose Account` / `Destination Account` sheet with circular `✕` and `✓` header actions, search bar, uppercase section headers (`BANK ACCOUNTS`, `CREDIT CARDS`, `CASH & WALLETS`, `INVESTMENTS`, `EMERGENCY FUND`, `PEER BALANCES`), account cards with bank logos or category badges, active highlighted border, and a bottom `+ Add new account` pill button. Bottom calculator keypad sheet features currency pill, live calculation preview, note & date shortcut modal, 4x4 keypad with haptics and math operators (`+`, `-`, `×`, `÷`, `.`, `0-9`, `⌫`, `=`), and prominent full-width `Save` button. The transaction ledger (`all-money-transactions.tsx`) is revamped in the new theme with a clean, uncluttered layout: a streamlined SVG Ticket-Style Summary Hero Card (`getTicketCardPath`, 152px height) in the unified native theme (`currColors.card`, `currColors.border`) tracking Net Cash Flow on top and Income & Expenses in two balanced rows below matching the dashboard top card layout (without count clutter), a 4-tab segmented type switcher pill bar (`All`, `Spent`, `Income`, `Transfer`), active filter chips in `currColors.cardSecondary` with 1-tap dismiss, borderless daily connected card groups (`borderRadius: 16`, `borderCurve: 'continuous'`, seamless fill) housing clean transaction rows with high-resolution 3D category icons and clean typography-focused amount labels (eliminating bulky pill box backgrounds), a bottom-right floating action button (`+ Log Transaction`) in vibrant Money Teal, and a collapsible Bottom Sheet Filter modal with 3D category icons and date presets.
*   **Loan & EMI Tracker (`money-loans`) & Add Loan Form (`add-loan`)**: Centered top screen header matching the Accounts page typography (`Outfit_600SemiBold`, 20px, letter-spacing -0.5), active item count badge pill in high-contrast neutral styling, clean contextual titles (`Loans` or `Subscriptions`), and bottom-right floating action button (`styles.floatingAddBtn`) hovering seamlessly above the floating island dock navigation bar in vibrant Money Teal (`currColors.tintMoney`) with high-contrast icon and clean elevation. Features a high-contrast segmented switcher between Loans and Subscriptions (`currColors.cardSecondary` / `#FFFFFF` active pill tabs), minimal top SVG Ticket-style Hero card (`getTicketCardPath`) in unified native theme (`fill={currColors.card}`, `stroke={currColors.border}`) tracking monthly burdens with left & right semicircular notch cutouts and perforated divider, clean uppercase contextual label (`TOTAL MONTHLY EMI` / `TOTAL MONTHLY SUBSCRIPTIONS`), clean typography (`Outfit_400Regular`, 24px), and bottom stub tracking `Total Outstanding` (for Loans) or `Total Amount` (for Subscriptions). **Unified Connected Card Group Architecture**: All pastel background colors (butter yellow, lilac, folder palettes) have been replaced with the unified native Gainbase theme (`currColors.card`, `currColors.border`, `currColors.text`, `currColors.textSecondary`, and `currColors.tintMoney`). Items are organized into a cohesive, connected card block (`styles.cardsGroup`, `borderRadius: 16`, `borderCurve: 'continuous'`, `currColors.card` with subtle hairline border dividers) matching recent transactions. Each item row displays title (`Outfit_600SemiBold`), subtitle with EMI amount, billing frequency, and linked account name, paired with the circular progress 3D icon (`CircularProgress3DIcon`) using `currColors.tintMoney` for active loans or category 3D icon (`Category3DIcon`) for subscriptions. Section headers for completed/past items (`COMPLETED LOANS`, `CANCELLED / PAST`) maintain styled count badge pills and their own connected card block. **Native Slide & Edge Swipe-Back Navigation**: Standard stack push navigation (`router.push('/loan-details/' + item.id)` and `router.push('/subscription-details/' + item.id)`) using `slide_from_right` transition and full native iOS interactive edge swipe-back gesture support (`gestureEnabled: true`). Internal detail pages (`loan-details/[id]` and `subscription-details/[id]`) feature clean symmetrical modern hero cards (`currColors.card`, `currColors.border`, high-contrast action buttons: `#FFFFFF` in dark, `#1C1917` in light), non-pastel schedule rows, and progressive loading controls. Adding/editing loans uses the **Add / Edit Loan Form** (`app/add-loan.tsx`): a unified single-page form matching the Investments Add Transaction design system (`add-transaction.tsx`) with circular `X` / `Check` top header icon buttons, grouped card sections for Loan Details, Principal Borrowed & Outstanding balance, Interest & Tenure with quick preset pills, live amortization breakdown, compact first EMI date picker, and linked auto-debit account selector via `AccountPickerModal`.
*   **Subscription Manager (`money-loans` sub-tab) & Add Subscription Form (`add-subscription`)**: Tracking active SaaS subscriptions, recurring cycles, monthly cost burdens, auto-advancing billing cycles, and grouped service details. Both detail pages and the **Add / Edit Subscription Form** (`app/add-subscription.tsx`) use the unified native single-page form design (eliminating multi-step wizard journeys): circular `X` / `Check` top header icon buttons, grouped card sections for Service Details with 3D icon auto-prediction, Billing & Cost with cycle selector pills (`Monthly`, `Yearly`, `Quarterly`, `Weekly`) and live monthly/annualized burn-rate calculations, compact renewal date picker, and linked payment account selector via `AccountPickerModal`.

---

## 4. State Management (Zustand Stores)

All stores use `AsyncStorage` via Zustand's `persist` middleware to survive app restarts.

### 1. `useAppModeStore` (`app-mode-storage`)
*   **Purpose**: Manages the current application UI mode.
*   **State**:
    *   `activeMode`: `'investments' | 'money'`
    *   `isTransitioning`: Boolean indicating tab animation state.
*   **Actions**:
    *   `setActiveMode(mode)`
    *   `setIsTransitioning(val)`

### 2. `usePortfolioStore` (`portfolio-storage`)
*   **State**:
    *   `transactions`: Complete list of stock/ETF transactions (`id`, `symbol`, `type` [BUY/SELL], `quantity`, `price`, `date`, `broker`). Automatically validates and sanitizes all transaction IDs to unique strings during addition, import, and rehydration.
    *   `tickers`: Array of ticker metadata (yesterday close, current price, company name, asset type, sector, currency, etc.) fetched from the `public.tickers` table in Supabase and enriched with Twelve Data.
    *   `isPrivacyMode`: Boolean.
    *   `showCurrencySymbol`: Boolean (shows or hides `₹`).
    *   `theme`: `'system' | 'light' | 'dark'`.
    *   `watchlist`: List of ticker symbols.
    *   `deletedTransactionIds`, `deletedWatchlistIds`: Lists of deleted records to track offline deletions for Supabase cloud sync.
    *   `forecastYears`, `targetCorpus`, `sipStepUp`, `manualMonthlySIP`, `isInflationAdjusted`.
*   **Actions**:
    *   `addTransaction(transaction)`: Inserts new transaction with guaranteed string ID and timestamp.
    *   `removeTransaction(id)`: Safely removes transaction by string ID comparison and queues ID for Supabase deletion sync.
    *   `updateTransaction(id, transaction)`: Safely updates transaction by string ID.
    *   `importTransactions(transactions)`: Sanitizes IDs and appends imported records.
    *   `fetchSingleTicker(symbol, forceRefresh?)`: Implements a multi-client 30-minute cache window (`TICKER_CACHE_TTL_MS = 30 * 60 * 1000`). If Supabase has a record updated within the last 30 minutes, returns it directly to conserve 12api quotas; if expired (> 30 mins) or `forceRefresh = true`, fetches from Twelve Data API (`fetchTwelveDataQuote`), updates local Zustand store for both base and exchange-prefixed variants, and asynchronously upserts to Supabase `tickers` with a new timestamp. Gracefully falls back to Supabase and local memory if offline.
*   **Calculations / Selectors & Symbol Normalization**:
    *   `createTickerResolver(tickers)`: Universal symbol resolution engine indexing exact symbols, normalized base tickers (via `normalizeTickerKey`), and prefixed variants (`NASDAQ:`, `NYSE:`, `NSE:`, `BSE:`). Prioritizes positive valuations and primary sync records.
    *   `calculateSummary()`: Returns total cost, current value, realized/unrealized gains, XIRR, and 1-day/1-year returns using `createTickerResolver`.
    *   `getAllocationData(dimension)`: Allocates portfolio weights based on sector, broker, etc. using `createTickerResolver`. Automatically filters out zero-investment / liquidated items (`(value > 0 && quantity > 0)`), preventing 0-value holdings from displaying in charts or allocation lists. For `Broker` dimension, accurately evaluates multi-broker stock positions per `(symbol, broker)` pair.
    *   `getHoldingsData(brokerFilter?)`: Aggregates buy/sell transactions into current positions (or filtered per broker), resolving prices via `createTickerResolver` to prevent exchange prefix mismatches. Excludes fully liquidated positions (`quantity <= 0` or zero current/invested value).

### 3. `useMoneyStore` (`money-manager-storage`)
*   **State**:
    *   `accounts`: List of monetary accounts (e.g., Bank, Credit Card, Cash, or Investments). Investment accounts can be linked to a portfolio broker via `linkedBroker`. Supports custom account order positioning.
    *   `accountTypesOrder`: Custom display order array for account type sections on the Accounts screen.
    *   `moneyTransactions`: List of income and expense transactions.
    *   `loans`: Borrowed or lent funds with principal, interest rate, duration, and EMI configuration. Supports "EMIs Already Paid" tracking upon loan creation with automatic amortization schedule computation and historical EMI payment generation. Outstanding amounts are automatically reconciled against `emiPayments` on store rehydration and cloud sync, updating `updatedAt` timestamps.
    *   `emiPayments`: Log of EMI transaction logs (linked to transactions via `transactionId`).
    *   `budgets`: Set budgets per month/year with deterministic category IDs, updatedAt ISO timestamps, and AsyncStorage deduplication on rehydration.
    *   `subscriptions`: Active repeating subscriptions.
    *   `subscriptionPayments`: Log of subscription payment logs (linked to transactions via `transactionId`).
    *   `categories`: List of tags for income/expense categorization.
    *   `deletedAccountIds`, `deletedTransactionIds`, `deletedLoanIds`, `deletedEmiPaymentIds`, `deletedBudgetIds`, `deletedBudgetCategoryIds`, `deletedSubscriptionIds`, `deletedSubscriptionPaymentIds`: Lists of deleted records to track offline deletions for Supabase cloud sync.
*   **Actions**:
    *   `setAccountTypesOrder(order)`: Persists customized ordering of account type sections.
    *   `reorderAccounts(accounts)`: Persists customized ordering of individual accounts.
    *   `addBudget(budget)`: Inserts or updates budget with guaranteed string ID and timestamp, preventing duplicate ID accumulation.
    *   `updateBudget(id, updates)`: Updates budget with fresh ISO timestamp.
    *   `removeMoneyTransaction(id)`: Deletes a transaction, adjusts account balances, and automatically removes linked EMI/subscription payments (reverting loan outstanding balance/billing cycles).
    *   `removeEMIPayment(paymentId)`: Directly removes an EMI payment and automatically reverts the loan outstanding balance, linked expense transaction, and refunded source account balance with updated ISO timestamps.
    *   `removeSubscriptionPayment(paymentId)`: Directly removes a subscription payment log and reverts the billing cycle.
*   **Calculations / Selectors**:
    *   `getNetWorth()`: Computes total assets (investment values + bank balances) minus liabilities (loans). Accounts linked to a broker dynamically evaluate active portfolio investment values instead of static manual balances.
    *   `getMonthlyEMIBurden()`, `getMonthlySubscriptionBurden()`.
    *   `getCategorySpending(budgetId, year, month)`.

### 4. `useAiStore` (`ai-storage`)
*   **Purpose**: Manages Gemini AI conversation state, API credentials, active model configuration, and background AI insights schedules.
*   **State**:
    *   `geminiApiKey`: User-provided Gemini developer API key.
    *   `selectedModel`: Current model ID (e.g. `gemini-1.5-flash`, `gemini-2.0-flash`, `gemini-2.5-flash`).
    *   `messages`: Chronological conversation history (`id`, `role`, `content`, `timestamp`, `action`).
    *   `aiStockInsights`: Cached AI stock insights for investments.
    *   `lastAiInsightsRunTimestamp`: Epoch timestamp of last successful background insight generation.
    *   `isAiGeneratingBackground`: Boolean indicating active background analysis execution.
*   **Chat Action System (`ChatAction`)**:
    *   Supports typed action cards embedded within messages:
        - `'add_transaction'` & `'create_account_and_add_transaction'`: 1-tap ledger logging with 3D icons, Indian currency formatting, and spending necessity guidance.
        - `'pay_emi'`: 1-tap loan EMI payment recording with principal/interest amortization updates.
        - `'pay_subscription'`: 1-tap SaaS subscription payment logging with renewal cycle auto-advancement.
        - `'show_investments'`: Interactive live portfolio snapshot card with current value, invested cost, total returns, day P&L, XIRR, top holdings chips, and deep link to portfolio dashboard.
        - `'show_loans'`: Interactive active loans and debt burden card with total outstanding debt and monthly EMI totals.
        - `'show_subscriptions'`: Interactive recurring subscriptions card with monthly burn and upcoming renewal tracking.
*   **Empty State Starter Suggestions**:
    *   When conversation history is empty (`messages.length === 0`), displays continuous interlocking curved pastel ribbon cards adopting the exact visual architecture of the Loans list (`money-loans.tsx` via `getInterlockingCardPath`).
    *   On the right tab lobe, replaces 3D icons with a dark circular button containing a crisp white diagonal arrow (`↗` / `ArrowUpRight`), matching the high-contrast aesthetic.
    *   On the left body, displays prominent bold titles and prompt preview subtitles in curated pastel palettes (Butter Yellow, Mint, Lilac, Sky Blue, Warm Amber, Soft Rose).
    *   Tapping any card immediately dispatches the prompt, initiates the conversation, and renders interactive response cards without requiring typing.
*   **Quick Suggestions Carousel**:
    *   A horizontal scrollable pastel capsule chip bar with dark circular arrow badges above the floating input container when conversation history exists (`messages.length > 0`), enabling one-tap follow-up inquiries.
*   **Background 12-Hour Runner (`AiBackgroundService`)**:
    *   Runs automatically on app launch every 12 hours via [services/AiBackgroundService.ts](file:///Users/akashsharma/Documents/Gainbase/services/AiBackgroundService.ts), verifying that a valid Gemini API key is configured before silently refreshing financial diagnosis and insights without UI interruption.

---

## 5. Business Logic & Financial Calculations

### 📈 Internal Rate of Return (XIRR) & Date Arithmetic
*   **Location**: [finance.ts](file:///Users/akashsharma/Documents/Gainbase/lib/finance.ts#L10-L170)
*   **Methodology**: Newton-Raphson numerical iterative solver with Bisection fallback.
*   **Formula**:
    $$\sum_{i=1}^{n} \frac{CF_i}{(1 + rate)^{d_i / 365}} = 0$$
    Where $CF_i$ is cashflow transaction amount (positive/negative), $d_i$ represents the number of days elapsed since the first transaction. The solver iterates up to 60 times to converge at a precision of $10^{-6}$.
*   **Short-Term Holding Stability**: When total holding duration is under 30 days, annualizing returns produces extreme volatility; the engine automatically returns simple percentage return. Solvers clamp realistic rates within $[-99\%, +500\%]$ to prevent numerical divergence.
*   **Calendar & Cycle Clamping (`advanceDateByCycle`)**: Recurring cycles (weekly, monthly, quarterly, yearly) preserve original day of the month and clamp to each target month's maximum valid days (preventing JavaScript 31st day overflow skips into subsequent months). Used across subscriptions, loan tenures, and analytics timeframes.

### 🚀 Future Wealth Projection
*   **Location**: [finance.ts](file:///Users/akashsharma/Documents/Gainbase/lib/finance.ts#L171-L260) & [ForecastCard.tsx](file:///Users/akashsharma/Documents/Gainbase/components/ForecastCard.tsx)
*   **Methodology**: Monthly compounded returns on base value, plus recurring SIP contributions that step up annually by a given percentage. Expected annual return for long-term multi-year projections is sanitized and bounded within realistic market boundaries ($1\% - 30\%$, defaulting to $12\%$ benchmark if portfolio history is empty or non-positive), preventing exponential numerical overflow. Optionally discounts the final projected value by the annual inflation rate ($6\%$ default) to show current purchasing power. Forecast card UI applies dynamic flexbox constraints and text containment to guarantee clean presentation.

### 💡 Portfolio Insights Trigger Rules
*   **Location**: [useInsights.ts](file:///Users/akashsharma/Documents/Gainbase/hooks/useInsights.ts)
*   **Triggers**:
    *   **Sell**: Concentration $> 25\%$ (High Risk), Stop Loss $< -15\%$ (Tax-Loss Harvesting).
    *   **Hold**: Profit Book $> 30\%$ (Booking Profit).
    *   **Buy / Add**: Concentration $< 2\%$ (Sub-scale Holding), Large-cap buffer tracking, DCA Opportunity.
    *   **Not Sure**: Extreme volatility, 52W high/low proximity, winning/losing streaks, sector concentration, sync freshness.

### 🌐 Real-Time Market Data & Live Quote Hydration (Twelve Data & Supabase)
*   **Location**: [TwelveDataService.ts](file:///Users/akashsharma/Documents/Gainbase/services/TwelveDataService.ts), [usePortfolioStore.ts](file:///Users/akashsharma/Documents/Gainbase/store/usePortfolioStore.ts), and [stock-details/[symbol].tsx](file:///Users/akashsharma/Documents/Gainbase/app/stock-details/[symbol].tsx).
*   **Symbol Normalization (`normalizeTickerKey`)**:
    *   Strips exchange prefixes (`NASDAQ:`, `NYSE:`, `NSE:`, `BSE:`, `BOM:`) and suffixes (`:NASDAQ`, `:NYSE`, `:NSE`, `:BSE`, `.NS`, `.BO`), bridging discrepancies between user transaction records (e.g. `GOOGL`), Google Sheets sync formulas (e.g. `NASDAQ:GOOGL`), and market data APIs.
*   **Live Price Pipeline & 30-Minute Shared Cache**:
    *   `fetchSingleTicker` enforces a 30-minute freshness threshold (`TICKER_CACHE_TTL_MS = 30 * 60 * 1000`).
    *   When any client requests a ticker, it checks if Supabase `tickers` has an entry where `Date.now() - updated_at < 30 minutes`. If fresh, Supabase data is returned immediately without contacting Twelve Data.
    *   If the record is older than 30 minutes (or during manual pull-to-refresh where `forceRefresh = true`), it queries Twelve Data, converts foreign currencies to INR using live forex rates (`getRateToINR`), updates the store, and updates Supabase with the new `updated_at` timestamp so all subsequent requests across all users/devices reuse the fresh quote for the next 30 minutes.
    *   **Automated ETF & Free-Tier Fallback (`fetchYahooFinanceQuote`)**: Twelve Data's free tier restricts Indian ETFs (such as `SETFGOLD`, `NIFTYBEES`, `GOLDBEES`, `SILVERBEES`) with HTTP 404 when queried without exchange suffix. The pipeline automatically formats Indian ETFs to `:NSE` and cascades to dual-endpoint Yahoo Finance (`query1.finance.yahoo.com` and `query2.finance.yahoo.com`), seamlessly hydrating real-time prices, 52W range, and tagging `Asset Type: 'ETF'`.
    *   **Live Store Protection & Holdings Auto-Hydration**:
        *   `fetchTickers` intelligently merges incoming Supabase / Google Sheet data with existing local store prices: if an incoming record has price `0`, `null`, or `<= 0` (e.g. Google Finance `#N/A` for Indian ETFs), any existing positive price in local storage is strictly **preserved** rather than overwritten with 0.
        *   Whenever `fetchTickers` runs, it scans the user's active holdings: any held asset whose price is missing or `<= 0` is automatically triggered for background live quote hydration via `fetchSingleTicker(sym, true)`, eliminating the need to manually search on Explore to load prices.
        *   Financial evaluation engines ([calculateSummary](file:///Users/akashsharma/Documents/Gainbase/store/usePortfolioStore.ts), [getHoldingsData](file:///Users/akashsharma/Documents/Gainbase/store/usePortfolioStore.ts), [getMonthlyAnalysis](file:///Users/akashsharma/Documents/Gainbase/store/usePortfolioStore.ts), [getYearlyAnalysis](file:///Users/akashsharma/Documents/Gainbase/store/usePortfolioStore.ts), [getAnalyticsData](file:///Users/akashsharma/Documents/Gainbase/store/usePortfolioStore.ts)) enforce safe positive price evaluation: if `Current Value <= 0`, they fallback to `Yesterday Close` or `avgPrice` (cost basis) rather than evaluating `0 ?? avgPrice` to `0`, ensuring held assets are never excluded from total portfolio value.
    *   Offline and busy-tier protection: smoothly cascades to Supabase `tickers` table and local Zustand memory cache.
*   **Stock Details Studio (`stock-details/[symbol].tsx`)**:
    *   Hydrates quote on mount (using 30-minute cached data if fresh) and provides pull-to-refresh (`RefreshControl`) with `forceRefresh = true` for on-demand market quote updates.

### 📅 Loan Installment & Next EMI Schedule Resolution
*   **Location**: [finance.ts](file:///Users/akashsharma/Documents/Gainbase/lib/finance.ts#L150-L270) (`getNextLoanDuePayment`)
*   **Methodology**: Accurately tracks cumulative payment credits and monthly advance rollovers. When multiple EMI payments are logged in the same calendar month or in advance, the engine advances the next unpaid due date by the exact number of excess installment credits ($+K$ months), preventing already-paid future installments from erroneously appearing in the 14-day upcoming payments dashboard.

### 🤖 Gainbase AI Assistant Chat & Natural Language Action Execution
*   **Location**: [ai-chat.tsx](file:///Users/akashsharma/Documents/Gainbase/app/ai-chat.tsx) & [useAiStore.ts](file:///Users/akashsharma/Documents/Gainbase/store/useAiStore.ts)
*   **Capabilities**:
    *   **Transaction Necessity Guidance ("Was it needed or not?")**: Evaluates every user expense, peer loan, or purchase intent with candid financial feedback (Essential Need vs Discretionary Want vs Receivable / Peer Loan vs Investment).
    *   **Natural Language Action Detection**: Parses ledger commands directly from conversational chat (e.g. *"I gave 500rs to Rajat"*, *"Spent 450 on food"*, *"Paid 15000 home loan EMI"*, *"Paid Netflix subscription"*).
    *   **Interactive Approval Card**: Displays a dedicated card UI inline in chat showing account targets, loan/subscription linkages, amounts, necessity badges, and explicit **Approve Action** / **Dismiss** buttons before mutating local stores.
    *   **Automatic Account & EMI Linkage**:
        *   Creates `receivable`, `payable`, `wallet`, or `savings` accounts automatically on confirmation if the target account does not yet exist.
        *   When an EMI payment is approved, automatically links to the loan in `loans`, registers the payment via `addEMIPayment` (reducing outstanding balance and logging into amortization history on the EMI page), and posts the expense transaction.
        *   When a subscription payment is approved, logs via `addSubscriptionPayment` and automatically advances the subscription renewal cycle.

---

---

## 6. Background Automation & Cloud Sync

### A. 12-Hour Background AI Insights Engine
*   **Location**: [AiBackgroundService.ts](file:///Users/akashsharma/Documents/Gainbase/services/AiBackgroundService.ts), [useAiStore.ts](file:///Users/akashsharma/Documents/Gainbase/store/useAiStore.ts), and mounted in [_layout.tsx](file:///Users/akashsharma/Documents/Gainbase/app/_layout.tsx).
*   **Behavior**:
    *   **Trigger**: Automatically checks on app start (after Zustand store hydration) and on foreground resume (`AppState === 'active'`).
    *   **Throttling**: Enforces a strict 12-hour interval (`12 * 60 * 60 * 1000` ms) using `lastAiInsightsRunTimestamp` persisted in `useAiStore`.
    *   **API Key Guard**: If the user has not configured a Gemini API key (`!geminiApiKey?.trim()`), the runner immediately terminates without executing or throwing alerts.
    *   **Silent Generation**: Evaluates active Stock Portfolio positions (`aiStockInsights`), silently updating stores in the background without navigating away from the current screen or interrupting the user.

### B. Background Data Backup
*   **Location**: [backgroundFetch.ts](file:///Users/akashsharma/Documents/Gainbase/tasks/backgroundFetch.ts)
*   **Behavior**: Fires periodically (every 24 hours) in the background. Attempts to serialize user transactions/portfolio data to `Gainbase/data.json` under `FileSystem.documentDirectory` for secure local backup.

### C. Supabase Cloud Sync & Authentication
*   **Location**: [syncEngine.ts](file:///Users/akashsharma/Documents/Gainbase/utils/syncEngine.ts) & [cloud-backup.tsx](file:///Users/akashsharma/Documents/Gainbase/app/cloud-backup.tsx)
*   **Authentication Methods**: Supports Cross-Platform Native Google Sign-In (`@react-native-google-signin/google-signin`):
    *   **iOS**: Configured with `GOOGLE_IOS_CLIENT_ID` and `iosUrlScheme` (`com.googleusercontent.apps...`) in `app.json`.
    *   **Android**: Handled natively by Google Play Services. Uses `com.akashsharma.gainbase` package name and signing certificate SHA-1 fingerprint (registered as an Android OAuth Client ID in Google Cloud Console). Both platforms request ID Tokens against `GOOGLE_WEB_CLIENT_ID`, which Supabase Auth validates via `supabase.auth.signInWithIdToken`.
*   **Sync Behavior**: 
    1.  Automatically triggers on app launch (once local Zustand persist hydration from AsyncStorage finishes) and manual trigger on the Cloud Sync screen.
    2.  Compares local and remote database rows by unique `id` and `updatedAt` timestamps.
    3.  Upserts new/edited items in batch to Supabase.
    4.  Processes deletions (hard deletes / synchronization) without losing cloud backups during local device resets.
    5.  When local data is cleared or empty on the device, cloud sync automatically adopts the device and pulls all cloud data down cleanly without device mismatch blocks.
    6.  Sanitizes and normalizes all timestamp and date fields to valid ISO-8601 strings (preventing PostgreSQL empty string timestamp syntax errors).
    7.  Features intelligent content-fingerprint deduplication across all 10 tables, preventing double records and automatically purging duplicate cloud copies on resync.
    8.  Maintains strict foreign key integrity by dynamically remapping parent IDs (e.g. accounts, loans, budgets, subscriptions) on child entities, pushing parent tables first, and deleting child records before parents.
    9.  Syncs the `logo` column for accounts (added to local store and remote Supabase db table `accounts`).
    10. Synchronizes custom `categories`, `categoryMetadata`, `loan_icons`, and `subscription_icons` via Supabase Auth `user_metadata` (`supabase.auth.updateUser`) and database tables, ensuring 3D icons, loan/subscription custom icons, and category metadata seamlessly persist across multi-device sync and cloud backup restores without resetting.
    11. Full 4-Way Data Pipeline Coverage: Cloud Sync (Supabase), Sample Templates (.xlsx multi-sheet), JSON/Excel Backup (.json / .xlsx), Import (.xlsx / .csv), and Export (.xlsx) span all 8 financial entities (Transactions, Accounts, Loans, EMIPayments, Subscriptions, SubscriptionPayments, Budgets, Categories) with zero data loss.

### C. Ticker Price Synchronization & Market Data
*   **Behavior**:
    1. **Google Sheet & Supabase Integration**: Portfolio ticker metadata (Current Value, Yesterday Close, High52, Low52, Company Name, Asset Type, Sector, PE, Market Cap, Historical data) is ingested directly from the user's Google Sheet into Supabase `public.tickers` table.
    2. **Local Store Hydration (`fetchTickers`)**: `usePortfolioStore` fetches authentic ticker records from Supabase on app start, sync, and pull-to-refresh. Merges intelligently with local store state without wiping existing live prices (protecting against zero/null overwrites from Google Sheet formulas for ETFs), and automatically initiates live quote fetches for any active user holdings that lack pricing.
    3. **Twelve Data Market Data Integration (`TwelveDataService`)**: Provides on-demand real-time stock quotes, 52-week high/low metrics, and official logos for global equities and Indian tickers as a live fallback and expansion layer. Search queries are strictly filtered to the top 4 premier exchanges (**NYSE, NASDAQ, NSE, BSE**), automatically excluding obscure secondary cross-listings. Foreign currencies (USD/EUR/etc.) are automatically converted to INR using real-time Forex exchange rates.
    4. **High-Resolution Stock Logo Engine (`getCompanyLogoUrl`)**: Dynamically resolves official company logos across the application (Stock Details Hero Card, Explore search & watchlist, Top Movers, Holdings/Allocations, and Transaction Pickers) matching against clean company domains, Twelve Data logos, and ticker symbols.
    5. **Direct Google Sheet Search**: Search across **Explore** and **Add Transaction** operates directly and exclusively against the user's authentic Google Sheet database (`tickers` store), matching symbols and company names without external dictionaries.

### D. Native iOS Scene-Based Lifecycle & OTA Integration (iOS SDK Compatibility)
*   **Architecture**: Conforms to Apple's modern `UIScene` lifecycle required by recent iOS SDKs.
*   **Scene Delegation**: [SceneDelegate.swift](file:///Users/akashsharma/Documents/Gainbase/ios/Gainbase/SceneDelegate.swift) manages the `UIWindow` and boots React Native via `appDelegate.reactNativeFactory.startReactNative`, handling scene connections, universal links, and deep link URL events.
*   **App Delegation & OTA Startup**: [AppDelegate.swift](file:///Users/akashsharma/Documents/Gainbase/ios/Gainbase/AppDelegate.swift) initializes `ExpoReactNativeFactory` using the standard Expo SDK 52 delegate structure (`ReactNativeDelegate.bundleURL()` points cleanly to `main.jsbundle` in Release mode). The internal `ExpoUpdatesReactDelegateHandler` automatically handles the background update checks and replaces the root view whenever a new OTA bundle is ready.
*   **Configuration**: [Info.plist](file:///Users/akashsharma/Documents/Gainbase/ios/Gainbase/Info.plist), [Expo.plist](file:///Users/akashsharma/Documents/Gainbase/ios/Gainbase/Supporting/Expo.plist), and [app.json](file:///Users/akashsharma/Documents/Gainbase/app.json) declare `UIApplicationSceneManifest` and `EXUpdates` credentials.

---

### E. 3D Icon System (Category3DIcon)

*   **Catalog**: `constants/Category3DIcons.ts` → `CATEGORY_3D_ICONS_LIST` (source of truth; each item: `{ id, name, group, path, keywords }`). Includes high-resolution 3D asset for Account Transfers (`transfer` / 3D Curved Exchange & Cycle Arrows).
*   **Resolver**: `components/Category3DIcon.tsx` resolves icons by:
    1. Direct key match in `LOCAL_3D_ICON_MAP`
    2. Exact compound category mapping in `KEYWORD_TO_ID` (e.g., `'Shopping - Electronics'` → `laptop`, `'EMI Payments'` → `credit_card`, `'Subscriptions - OTT'` → `tv`, `'Subscriptions - WiFi'` → `internet`, `'Transport - Fuel'` → `fuel`, `'Transport - Cab'` → `car`, `'Travel/ Trips'` → `compass`, `'Food & Dining'` → `food`, `'Rent & Bills'` → `receipt`, `'Electricity Bill'` → `electric`, `'transfer'` / `'account transfer'` → `transfer`)
    3. ID or name match in `CATEGORY_3D_ICONS_LIST`
    4. Reverse token-level word matching
    5. Smart fuzzy suggestion ranking via `findBest3DIconForText`
    6. Heuristic keyword partial matching
    7. Fallback to `CategoryIcon` (vector) if no 3D asset matches. Rendered with `fadeDuration={0}` to eliminate Android's default 300ms fade-in transition and ensure instantaneous offline rasterization.
*   **Usage**:
    - **Category Icons**: `app/manage-categories.tsx` — full-page 3D icon picker grid. Icon ID stored in `Category.icon`. Features floating hover action button (FAB) in the bottom right corner for adding categories, responsive Bottom Sheet Drawer for adding and editing categories (cross-platform `KeyboardAvoidingView` with iOS `'padding'` and Android `'height'` plus full-width drawer overlay to prevent keyboard obstruction), live 3D icon preview card with auto-matching, tap to open full-page icon catalog, swipe-left-to-delete gesture (`react-native-gesture-handler` `Swipeable`), and drag-and-drop reordering (`react-native-draggable-flatlist`).
    - **Account Icons (Wallet, Receivable, Payable & Custom)**: `app/add-account.tsx` — icon picker available for `wallet`, `receivable`, and `payable` account types. Displayed cleanly on `app/(tabs)/money-accounts.tsx` directly as 3D floating icons without boxed wrappers (size 36, matching transaction feeds). Wallets render a dedicated 3D wallet/purse icon (`wallet`) by default, while receivables/payables and custom icon accounts render their respective 3D icons without background boxes.
    - **Budget Details, Transaction Feeds & Money Analytics**: Transactions and category breakdown lists in `components/MoneyDashboard.tsx`, `app/budget-details/[id].tsx`, `app/account-details/[id].tsx`, `app/money-analytics.tsx`, and `app/all-money-transactions.tsx` render unified 3D category and transfer icons.

### F. UI/UX Design System & Token Standardization
*   **Theme & Color Contrast System**: 
    *   **Light Theme Contrast & Accessibility**: Configured `textSecondary` to `#5C5C60` (5.1:1 contrast ratio against white `#FFFFFF`), `tintMoney` to `#00876E` (deep emerald teal for white mode, WCAG AA compliant), `border` to `#D8D8DC`, `cardSecondary` to `#EFEFF4`, and `tabIconDefault` to `#68686E`. This resolves washed-out text and invisible navigation icons on Android displays while preserving vibrant punchy `#00C9A7` in dark mode.
    *   **Themed Typography**: `<ThemedText>` automatically defaults to dynamic `currColors.text` (`#1C1C1E` in light theme, `#FFFFFF` in dark theme), preventing white-on-white text clipping across all screens and modals.
    *   **Dynamic Tooltips & Charts**: Gifted-Charts bar tooltips, heatmaps, and benchmark bars adapt dynamically to `currColors.card`, `currColors.border`, and `currColors.text`.
*   **Privacy Mode Masking**: Standardized on `'••••••'` (6 clean bullet dots) across all financial summary cards, holdings, stock details, analytics, forecasts, and history lists.
*   **Navigation & BackButton**: Unified `38x38` circular `<BackButton />` (`borderRadius: 19`, `hitSlop: 8`, subtle card background) across all stacked screens.
*   **Modal Form Standards**: Standardized iOS modal top bar with `Cancel` (`textSecondary`, `Outfit_500Medium`) on left and `Save` (accent color, `Outfit_600SemiBold`) on right.
*   **Amount Input Row Standard**: Right-aligned numeric inputs embed the currency prefix directly into the `TextInput` (`placeholder="₹ 0"` and `value={amount ? \`₹ ${amount}\` : ''}` with `styles.input` `flex: 1`, `textAlign: 'right'`), eliminating flex-shrink clipping or scroll-under text overlapping issues while keeping `₹` and the formatted digits seamlessly together at the right edge.
*   **Progress Bars & Gauges**: Standardized compact list rows to `height: 5, borderRadius: 2.5` and hero cards to `height: 8, borderRadius: 4` with `currColors.cardSecondary` track fill.
*   **Unified Account Selection System (`AccountLogoOrIcon`, `AccountSelectCard`, `AccountPickerModal`)**:
    *   **Trigger Card (`AccountSelectCard`)**: Standardized trigger component with dynamic left label (`Select Account` or custom e.g. `PAY FROM ACCOUNT`), right-aligned bank logo / account badge, account name, and `ChevronRight`.
    *   **Selector Modal (`AccountPickerModal`)**: Standardized full-screen modal featuring instant live search (`Search account...`), categorized sections (`BANK ACCOUNTS`, `CREDIT CARDS`, `CASH & WALLETS`, `INVESTMENTS`, `EMERGENCY FUND`, `PEER BALANCES`), balance badges, active selection highlight, and "Add new account" bottom pill action.
    *   **Unified Across Screens**: Standardized across Add Transaction (`app/add-money-transaction.tsx`), Log Loan EMI Modal (`app/loan-details/[id].tsx`), Prepay Loan (`app/prepay-loan/[id].tsx`), Add Loan (`app/add-loan.tsx`), Log Subscription Payment (`app/subscription-details/[id].tsx`), and Add Subscription (`app/add-subscription.tsx`).
*   **Modern Date-Grouped Transaction Card System**:
    *   **Date Group Headers**: Clean, uppercase chronological section headers (`TODAY`, `YESTERDAY`, `22 MAY 2024` with `fontSize: 11`, `Outfit_700Bold`, `letterSpacing: 0.8`).
    *   **Grouped Card Containers**: Encapsulates daily transactions in rounded cards (`borderRadius: 16`, `currColors.card`, `borderColor: currColors.border`) with subtle hairline item dividers.
    *   **Unboxed 3D Icons**: Rendered directly as floating 3D assets (`size: 34`, `fadeDuration: 0`) without bounding circles or colored boxes, ensuring 100% visual consistency with the rest of the application.
    *   **Typography & Amounts**: Primary title (`fontSize: 14`, `Outfit_600SemiBold`), category/account/broker subtitle (`fontSize: 11`, `Outfit_400Regular`), and right-aligned colored amounts (`fontSize: 14`, `Outfit_600SemiBold`, `#34C759` green for income/sell, `#FF3B30` red for expense/buy). Standardized across `app/all-money-transactions.tsx`, `app/(tabs)/two.tsx`, `components/MoneyDashboard.tsx`, `app/(tabs)/index.tsx`, and `app/account-details/[id].tsx`.
*   **Modern Upcoming Bills Pastel Carousel**:
    *   **Layout & Dynamic Visibility**: Horizontal edge-to-edge carousel in [components/MoneyDashboard.tsx](file:///Users/akashsharma/Documents/Gainbase/components/MoneyDashboard.tsx) displaying upcoming EMI and subscription payments with a "View All" header action and due count badge. The entire section is dynamically hidden when there are no upcoming bills due in the 14-day window (`upcomingPayments.length === 0`), completely eliminating empty placeholder states from cluttering the dashboard.
    *   **Card Materiality**: Compact, rounded cards (`width: 154`, `height: 106`, `borderRadius: 22`) cycling through a curated pastel palette (Soft Mint `#D1F5EC`, Lilac `#E9D5FF`, Butter Yellow `#FEF08A`, Peach `#FED7AA`, Sky `#BAE6FD`, Soft Rose `#FCE7F3`) with high-contrast text tones.
    *   **Visual Hierarchy**: Top row pairs a 3D icon (encircled by a dynamic SVG circular progress ring for loan EMIs tracking repayment %, and clean unboxed 3D icons for subscriptions) with right-aligned amount and dynamic countdown badge (`12 days left`, `Due today`, `Due tomorrow`), while the bottom row prominently displays the service/loan name.
*   **Step-by-Step Flow Architecture for Loans & Subscriptions**:
    *   **Dynamic Icon-Based Color Theming**: Both Add/Edit Loan (`app/add-loan.tsx`) and Add/Edit Subscription (`app/add-subscription.tsx`) dynamically compute their active journey pastel palette directly from the active icon using the exact same logic as list view cards (`getCardPaletteFromItem` in `constants/folderTheme.ts`). As the user selects or auto-predicts icons (e.g. `car` -> Sky Blue, `music` -> Mint Green, `tv` -> Lilac, `house` -> Butter Yellow, `gym` -> Soft Rose), the entire screen background, segmented progress track, card borders, active presets, and bottom sticky CTA bar adapt seamlessly in real-time.
    *   **Add Loan (`app/add-loan.tsx`)**: 4-step progressive setup with clean, distraction-free cards:
        - Step 1: `Name` (clean 3D icon picker button, loan name text input)
        - Step 2: `Amount` (`AMOUNT (₹)`, `OUTSTANDING BALANCE (₹)` with real-time autofill matching Amount)
        - Step 3: `Terms` (`INTEREST RATE (% P.A.)`, `TENURE (MONTHS)`, live amortization calculation)
        - Step 4: `Schedule` (clean Start Date picker row without duplicated header, `INSTALLMENTS PAID`, `AUTO-DEBIT ACCOUNT`)
        - Keyboard-avoiding bottom CTA bar and native compact iOS/Android date pickers.
    *   **Add Subscription (`app/add-subscription.tsx`)**: 3-step progressive setup:
        - Step 1: `Name` (clean 3D icon preview, subscription name input)
        - Step 2: `Billing` (`AMOUNT (₹)`, `BILLING CYCLE` cards, live cash-flow impact calculation)
        - Step 3: `Renewal` (clean Renewal Date picker row without duplicated header, `PAYMENT ACCOUNT`, confirmation dossier)
*   **Branding & App Icon**: Configured with the **Infinite Growth Ribbon** aesthetic (3D ascending mint-to-violet gradient loop on deep space black). `assets/images/icon.png` (1024x1024 universal icon), `assets/images/adaptive-icon.png` (Android adaptive icon), `assets/images/splash-icon.png` (launch mark), and `assets/images/favicon.png` with matching `#000000` splash and adaptive background fills in [app.json](file:///Users/akashsharma/Documents/Gainbase/app.json).
*   **Typography**: Outfitted with Google Font Outfit tokens via `<ThemedText type="...">` avoiding conflicting React Native font-weight overrides.

### G. Over-The-Air (OTA) Updates, Versioning & Build Management
*   **Engine**: `expo-updates` with Expo EAS Update cloud CDN.
*   **Channel & Branch Mapping**: Both the `production` channel (production release builds) and `preview` channel (internal test APK builds configured in `eas.json`) are pointed to the `production` branch (`eas channel:edit preview --branch production`). Native `Expo.plist` / `AndroidManifest.xml` request `expo-channel-name`.
*   **Runtime Version Matching**: `app.json` declares `"runtimeVersion": { "policy": "appVersion" }`. Every OTA update published targets all installed binaries that match the exact semantic version (e.g., `1.0.0`), preventing binary-mismatch crashes.
*   **Dynamic Version Resolver & Minimal Footer**: [utils/version.ts](file:///Users/akashsharma/Documents/Gainbase/utils/version.ts) exports `getAppVersionInfo()` which extracts the active `version`, native `buildNumber`, `runtimeVersion`, EAS `channel`, and live OTA update hash (`otaUpdateId`), formatting them into a standard label (e.g. `v1.0.0 (Build 2) • OTA #8f3a1b`).
*   **VersionCheckFooter Component**: [components/VersionCheckFooter.tsx](file:///Users/akashsharma/Documents/Gainbase/components/VersionCheckFooter.tsx) provides a minimalist footer embedded at the bottom of [app/(tabs)/profile.tsx](file:///Users/akashsharma/Documents/Gainbase/app/(tabs)/profile.tsx) and [app/settings.tsx](file:///Users/akashsharma/Documents/Gainbase/app/settings.tsx). Replaces bulky update banners with an elegant version label (`Gainbase v1.0.0 (Build 2)`) accompanied by an inline refresh button that checks for OTA updates via `expo-updates`, shows animated activity spinners during checks, and prompts one-tap app restart when updates download.
*   **In-App Mandatory OTA Update Sheet (`OTAUpdateNotification`)**: [components/OTAUpdateNotification.tsx](file:///Users/akashsharma/Documents/Gainbase/components/OTAUpdateNotification.tsx) is mounted globally in [app/_layout.tsx](file:///Users/akashsharma/Documents/Gainbase/app/_layout.tsx). Automatically checks for OTA updates in the background on app start and resume (`AppState === 'active'`, throttled to once every 10 minutes). When a new OTA bundle is fetched, it locks the screen with a darkened backdrop and presents a mandatory animated bottom sheet featuring a Sparkles hero badge, "MANDATORY UPDATE" pill, clear upgrade explanation, and a full-width **[ Restart App Now ]** primary button (calling `Updates.reloadAsync()`), guaranteeing users run the latest version.
*   **Profile Page Restructuring & Minimal Modern UI**: [app/(tabs)/profile.tsx](file:///Users/akashsharma/Documents/Gainbase/app/(tabs)/profile.tsx) matches the sleek, clean CRED-inspired layout styled with native Gainbase theme tokens:
    *   **Minimal Top Bar**: Circular back button (`ChevronLeft`) on the left and rounded `Support` pill with chat icon on the right linking to WhatsApp community/support.
    *   **User Profile Row**: Circular avatar with clean borders (no overlay badges), bold investor name, email/mobile text (unadorned, no icons), and dedicated circular edit pencil button `( ✎ )`.
    *   **Primary Hero Card**: Modern rounded container (`currColors.card`, `currColors.border`, `borderRadius: 20`) with 2 core financial summary rows:
        *   **Row 1 (Investments)**: `TrendingUp` icon, label, live formatted investments portfolio worth (`₹...` or privacy mask `••••••`), and subtle chevron. Tapping launches the Investments data sheet.
        *   **Row 2 (Net Worth)**: `Wallet` icon, label, overall computed net worth across accounts and investments, and subtle chevron. Tapping toggles privacy mode.
    *   **Grouped Flat List Sections**: Organized under signature Gainbase uppercase tracked section headings (`Outfit_700Bold`, `letterSpacing: 0.8`, `fontSize: 11`) with Title Case semi-bold row labels (`Outfit_600SemiBold`, `letterSpacing: -0.2`), crisp Lucide outline icons, and subtle chevrons:
        *   **DATA & BACKUPS**: `Investments Data` (opens stock sample, bulk import, backup, Excel export sheet), `Money Manager` (cashflow & ledger actions), and `Cloud Sync` (routes to `/cloud-backup`).
        *   **SETTINGS & PREFERENCES**: `Manage Categories` (routes to `/manage-categories`), `Settings` (routes to `/settings`), and `Help & Support` (WhatsApp discussion & support group).
        *   **ACTIONS**: `Delete All Data` (soft red `Trash2` with confirmation alert).
    *   **Edit Profile Modal**: Full-featured profile editor with clean image avatar, Name, Email, and Mobile inputs, and a high-contrast visible primary CTA button (`Save Changes`) wrapped inside a keyboard-aware scroll container.
    *   **Data Sheet Actions Modal**: Retains the 2-by-2 modal grid (`modalGridRow`) for [Download Sample], [Import Data], [Backup Data], and [Export Excel].
    *   **Floating Dock Clearance**: Padded bottom with dynamic safe-area insets (`insets.bottom + 100`) to guarantee no floating island dock overlap.
    *   **Version & OTA Updates**: Anchored cleanly by `<VersionCheckFooter />` at the bottom.
*   **Automated Version & Build Scripts**:
    *   `npm run bump:patch`: Increments patch version (e.g. `1.0.0` → `1.0.1`) and increments build numbers in `app.json` (iOS `buildNumber`, Android `versionCode`) and `package.json`.
    *   `npm run bump:minor`: Increments minor version (e.g. `1.0.0` → `1.1.0`) and increments build numbers.
    *   `npm run bump:build`: Increments internal build numbers without changing the user-facing semantic version.
    *   `npm run ota:publish`: Publishes an automated OTA update to the production channel (`eas update --branch production --auto`).

---

## 7. Maintenance Protocol for AI Agents

Whenever you make updates to the Gainbase codebase:
1.  **Locate Changes**: Note the modified folders/files.
2.  **Update Wiki**: If you change any store schema, calculation parameters, pages, or add new features, **immediately** update the corresponding sections of this `PROJECT_WIKI.md`.
3.  **Commit Document**: Keep the wiki updated in the same pull request or tool execution stream as your implementation.

---
*Wiki last updated: October 25, 2026 (Expo SDK 58 & React Native 0.88 upgrade)*

