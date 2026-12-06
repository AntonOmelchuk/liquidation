import { MINUTE_MS } from "@liquidation/domain/market/constants";

export const FOREX_FACTORY_EXPORT =
  "https://nfs.faireconomy.media/ff_calendar_thisweek.json";
export const FOREX_FACTORY_CACHE_MS = 60 * 60_000;
export const FOREX_FACTORY_RETRY_MS = 5 * 60_000;
export const PROVIDER_TIMEOUT_MS = 8_000;

export const MACRO_DAILY_CACHE_MS = 30 * MINUTE_MS;
export const MACRO_ODDS_CACHE_MS = 5 * MINUTE_MS;
export const MACRO_RETRY_MS = MINUTE_MS;
export const MACRO_LOOKBACK_DAYS = 35;
export const MACRO_SPREAD_SESSIONS = 5;
export const FRED_CSV_URL = "https://fred.stlouisfed.org/graph/fredgraph.csv";
export const FRED_RATE_SERIES = {
  LOWER: "DFEDTARL",
  UPPER: "DFEDTARU",
  ECB_DEPOSIT: "ECBDFR",
} as const;
export const TREASURY_CSV_BASE =
  "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/";
export const BUNDESBANK_TWO_YEAR_URL =
  "https://api.statistiken.bundesbank.de/rest/data/BBSSY/D.REN.EUR.A610.000000WT0202.A";
export const ECB_DEPOSIT_RATE_URL =
  "https://data-api.ecb.europa.eu/service/data/FM/D.U2.EUR.4F.KR.DFR.LEV";
export const FED_ODDS_API_URL =
  "https://predictionmarketspicks.com/api/public/fed-divergence";
export const FED_ODDS_USER_AGENT =
  "Liquidation/1.0 (+https://github.com/AntonOmelchuk/liquidation)";
export const FED_ODDS_BASIS = "per_meeting";
export const FED_ODDS_VENUE = "futures";
export const FED_ODDS_OUTCOME = {
  CUT_50: "CUT-50",
  CUT_25: "CUT-25",
  HOLD: "HOLD",
  HIKE_25: "HIKE-25",
  HIKE_50: "HIKE-50",
} as const;
export const FED_ODDS_ROUNDING_TOLERANCE = 0.00025;

export const BIQUOTE_API_URL = "https://biquote.io/api/";
export const BIQUOTE_CALENDAR_URL = BIQUOTE_API_URL + "calendar";
export const BIQUOTE_CALENDAR_CACHE_MS = 60_000;
export const BIQUOTE_CALENDAR_COUNTRIES = "US,EU,GB,JP,CH,CA,AU,NZ,CN";
export const BIQUOTE_CALENDAR_LIMIT = 500;
export const BIQUOTE_QUOTES_URL = BIQUOTE_API_URL + "latest";
export const QUOTE_RETRY_MS = 15_000;
export const BIQUOTE_MARKET_CLOSED = "closed";
export const BIQUOTE_TIME_EXACT = "exact";
export const BIQUOTE_TIME_DATE = "date";
export const BIQUOTE_HOLIDAY = "holiday";
export const BIQUOTE_PERCENT = "percent";
export const BIQUOTE_VALUE_SUFFIX = {
  thousands: "K",
  millions: "M",
  billions: "B",
  trillions: "T",
} as const;

export const REACTION_CANDLE_LIMIT = 32;
export const REACTION_RETRY_MS = 30_000;
export const COMPLETE_REACTION_CACHE_MS = 60 * 60_000;
export const MAX_CACHED_REACTIONS = 128;

export const REACTION_COLLECTION_INTERVAL_MS = MINUTE_MS;
export const REACTION_COLLECTION_RETRY_MS = 5 * MINUTE_MS;
export const REACTION_COLLECTION_LOOKBACK_MS = 24 * 60 * MINUTE_MS;
export const REACTION_COLLECTION_BATCH = 8;
