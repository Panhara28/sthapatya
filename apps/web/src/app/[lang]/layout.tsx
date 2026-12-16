import type { Metadata } from "next";
import { Suspense } from "react";
import { Inter, JetBrains_Mono, Kantumruy_Pro } from "next/font/google";
import { lang } from "next/root-params";
import Script from "next/script";
import { ThemeProvider } from "next-themes";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Sidebar, SidebarFallback } from "@/components/shell/Sidebar";
import { loadModules } from "@/lib/data";
import { I18nProvider } from "@/i18n/client";
import { DEFAULT_LOCALE, LOCALES, getDictionary, isLocale } from "@/i18n/dict";
import "../globals.css";

const mono = JetBrains_Mono({ variable: "--font-mono-ui", subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700"] });
const sans = Inter({ variable: "--font-sans-ui", subsets: ["latin", "latin-ext"] });
/** Khmer glyphs; sits after the Latin fonts in each stack so English text is unaffected. */
const khmer = Kantumruy_Pro({ variable: "--font-khmer-ui", subsets: ["khmer"], weight: ["400", "500", "600", "700"] });

export async function generateStaticParams() {
  return LOCALES.map((l) => ({ lang: l }));
}

async function currentLocale() {
  const l = await lang();
  return isLocale(l) ? l : DEFAULT_LOCALE;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = getDictionary(await currentLocale());
  return {
    title: { default: t.meta.title, template: `%s · ${t.meta.title}` },
    description: t.meta.description,
    alternates: { languages: { en: "/", km: "/km" } },
  };
}

async function Shell() {
  const modules = await loadModules();
  return <Sidebar modules={modules} />;
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  const locale = await currentLocale();
  const t = getDictionary(locale);
  return (
    <html lang={locale} className={`${mono.variable} ${sans.variable} ${khmer.variable} h-full`} suppressHydrationWarning>
      <head>
        {/* Apply the saved sidebar state before first paint (no flash of the wrong width). */}
        <Script id="sidebar-state" strategy="beforeInteractive">{`try{if(localStorage.getItem("atlas.sidebar")==="collapsed")document.documentElement.dataset.sidebar="collapsed"}catch(e){}`}</Script>
      </head>
      <body className="min-h-full">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          <I18nProvider locale={locale}>
          <TooltipProvider>
            <div className="flex min-h-screen flex-col lg:flex-row">
              <Suspense fallback={<SidebarFallback />}>
                <Shell />
              </Suspense>
              <div className="flex min-w-0 flex-1 flex-col">
                <main className="w-full flex-1 px-3 py-4 sm:px-5 lg:px-7 lg:py-6">{children}</main>
                <footer className="border-t">
                  <div className="hud-label flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-[9.5px] sm:px-5 lg:px-7">
                    <span>Sthāpatya · {t.footer.tagline}</span>
                    <span>{t.footer.keys}</span>
                  </div>
                </footer>
              </div>
            </div>
          </TooltipProvider>
          </I18nProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
