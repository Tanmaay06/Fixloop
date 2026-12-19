import type { SupportedLocale } from '@fixloop/shared-types';
import en from './en.json';
import hi from './hi.json';

export type TranslationDictionary = typeof en;

const dictionaries: Record<SupportedLocale, TranslationDictionary> = {
  en,
  hi,
};

export function getTranslations(locale: SupportedLocale): TranslationDictionary {
  return dictionaries[locale] ?? dictionaries.en;
}
