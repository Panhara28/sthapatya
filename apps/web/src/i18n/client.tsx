"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import { usePathname } from "next/navigation";
import { DEFAULT_LOCALE, LOCALE_COOKIE, getDictionary, localizePath, stripLocale, type Dictionary, type Locale } from "./dict";

interface I18nValue {
  locale: Locale;
  t: Dictionary;
  /** Locale-aware href for an app path ("/lesson/cdn" → "/km/lesson/cdn"). */
  href: (path: string) => string;
}

const I18nContext = createContext<I18nValue>({ locale: DEFAULT_LOCALE, t: getDictionary(DEFAULT_LOCALE), href: (p) => p });

export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const value = useMemo<I18nValue>(() => ({ locale, t: getDictionary(locale), href: (p) => localizePath(p, locale) }), [locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export const useI18n = () => useContext(I18nContext);

/** The current path without its locale prefix ("/km/lesson/cdn" → "/lesson/cdn"). */
export function useAppPathname(): string {
  return stripLocale(usePathname() ?? "/").path;
}

/** Switch language in place, keeping the current page, query and step hash. */
export function useSwitchLocale() {
  const pathname = usePathname() ?? "/";
  return useCallback(
    (next: Locale) => {
      // Remember the choice so unprefixed links open in this language (read by proxy.ts).
      document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
      const { path } = stripLocale(pathname);
      // Full load on purpose: the root layout (<html lang>, fonts) differs per locale.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign(`${localizePath(path, next)}${window.location.search}${window.location.hash}`);
    },
    [pathname],
  );
}
