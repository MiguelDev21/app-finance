"use client";

import { createContext, useContext } from "react";
import { getDict, type Lang } from "./index";

const LangContext = createContext<Lang>("es");

export function I18nProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

/** Diccionario del idioma actual para Client Components. */
export function useT() {
  const lang = useContext(LangContext);
  return { t: getDict(lang), lang };
}
