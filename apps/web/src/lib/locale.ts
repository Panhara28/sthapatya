import "server-only";
import { lang } from "next/root-params";
import { DEFAULT_LOCALE, getDictionary, isLocale, type Locale } from "@/i18n/dict";

/** Current request locale (from the [lang] root segment). */
export async function getLocale(): Promise<Locale> {
  const l = await lang();
  return isLocale(l) ? l : DEFAULT_LOCALE;
}

export async function getT() {
  return getDictionary(await getLocale());
}
