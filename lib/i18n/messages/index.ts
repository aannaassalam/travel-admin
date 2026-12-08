import { en as coreEn, fr as coreFr, DEFAULT_LOCALE, type Locale } from "../dictionaries";
import * as dutyFree from "./dutyFree";
import * as equipment from "./equipment";
import * as hotelEnquiry from "./hotelEnquiry";
import * as inventory from "./inventory";
import * as jobs from "./jobs";
import * as operations from "./operations";
import * as round12 from "./round12";
import * as system from "./system";
import * as transfers from "./transfers";
import * as vehicleSales from "./vehicleSales";
import * as visa from "./visa";
import ar from "./ar";
import es from "./es";
import pt from "./pt";
import ru from "./ru";
import zh from "./zh";

/** Every key of the panel: the core words plus each screen area's. */
const EN = {
  ...coreEn,
  ...dutyFree.en,
  ...equipment.en,
  ...hotelEnquiry.en,
  ...inventory.en,
  ...jobs.en,
  ...operations.en,
  ...round12.en,
  ...system.en,
  ...transfers.en,
  ...vehicleSales.en,
  ...visa.en
};
export type TranslationKey = keyof typeof EN;

const FR: Record<TranslationKey, string> = {
  ...coreFr,
  ...dutyFree.fr,
  ...equipment.fr,
  ...hotelEnquiry.fr,
  ...inventory.fr,
  ...jobs.fr,
  ...operations.fr,
  ...round12.fr,
  ...system.fr,
  ...transfers.fr,
  ...vehicleSales.fr,
  ...visa.fr
};

export const MESSAGES: Record<Locale, Partial<Record<TranslationKey, string>>> = {
  fr: FR,
  en: EN,
  // Each flat file, then the modules that carry their own languages.
  pt: { ...pt, ...dutyFree.pt, ...visa.pt, ...hotelEnquiry.pt, ...jobs.pt, ...round12.pt, ...equipment.pt },
  es: { ...es, ...dutyFree.es, ...visa.es, ...hotelEnquiry.es, ...jobs.es, ...round12.es, ...equipment.es },
  zh: { ...zh, ...dutyFree.zh, ...visa.zh, ...hotelEnquiry.zh, ...jobs.zh, ...round12.zh, ...equipment.zh },
  ar: { ...ar, ...dutyFree.ar, ...visa.ar, ...hotelEnquiry.ar, ...jobs.ar, ...round12.ar, ...equipment.ar },
  ru: { ...ru, ...dutyFree.ru, ...visa.ru, ...hotelEnquiry.ru, ...jobs.ru, ...round12.ru, ...equipment.ru }
};

/**
 * A key in this language, else in English, else French, else the key itself;
 * `{name}` placeholders filled from `vars`.
 */
export const translate = (
  locale: Locale,
  key: TranslationKey,
  vars?: Record<string, string | number>
) => {
  const raw = MESSAGES[locale]?.[key] ?? EN[key] ?? FR[key] ?? key;
  return vars ? raw.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : raw;
};

/**
 * The panel's language for code outside React (label maps, number formats,
 * toasts from the query cache). The I18nProvider sets it as it renders, before
 * the screens below it, so a helper called while rendering reads the language
 * that render shows.
 */
let current: Locale = DEFAULT_LOCALE;
export const setCurrentLocale = (locale: Locale) => {
  current = locale;
};
export const currentLocale = () => current;

/** translate() in the panel's current language: for helpers that have no hook. */
export const tr = (key: TranslationKey, vars?: Record<string, string | number>) =>
  translate(current, key, vars);
