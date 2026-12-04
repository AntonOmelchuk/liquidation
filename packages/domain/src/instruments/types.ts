import type {
  currencies,
  INSTRUMENT_ICON,
  INSTRUMENT_MARKET,
} from "./constants.ts";

export type Currency = keyof typeof currencies;
export type InstrumentMarket =
  (typeof INSTRUMENT_MARKET)[keyof typeof INSTRUMENT_MARKET];
export type InstrumentIcon =
  (typeof INSTRUMENT_ICON)[keyof typeof INSTRUMENT_ICON];
export type AssetCatalogEntry = readonly [
  symbol: string,
  name: string,
  icon: InstrumentIcon,
  market: InstrumentMarket,
];
export type Instrument = {
  symbol: string;
  name: string;
  icons: readonly string[];
  market: InstrumentMarket;
};
