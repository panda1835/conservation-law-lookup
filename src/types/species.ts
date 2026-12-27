import type { ListingStatus, Species } from "@/data/legalDocuments";
import type { TranslationValues } from "next-intl";

// Types for better type safety
export interface TaxonomicDetails {
  kingdom: boolean;
  phylum: boolean;
  class: boolean;
  order: boolean;
  family: boolean;
}

export interface TranslationFunction {
  (key: string, values?: TranslationValues): string;
}

export interface ExtendedSpecies extends Species {
  statusesByDocument: Record<string, ListingStatus[]>;
}
