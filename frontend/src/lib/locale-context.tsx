"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { DEFAULT_LOCALE, type Locale } from "@/lib/i18n";

type LocaleContextValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
};

const LocaleContext = createContext<LocaleContextValue | null>(null);

const STORAGE_KEY = "pdf-extract-locale";

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const lang=new URLSearchParams(location.search).get("lang");
    let stored=lang;
    if (lang !== "ja" && lang !== "en") {
      try { stored=localStorage.getItem(STORAGE_KEY); } catch { stored=null; }
    }
    if (stored === "en" || stored === "ja") {
      setLocaleState(stored);
    }
    setReady(true);
  }, []);

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    const url=new URL(window.location.href); url.searchParams.set("lang",next); window.history.replaceState(window.history.state,"",url);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* URL retains the selection */ }
  };

  useEffect(()=>{document.documentElement.lang=locale},[locale]);
  if (!ready) {
    return null;
  }


  return (
    <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>
  );
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used within LocaleProvider");
  }
  return ctx;
}
