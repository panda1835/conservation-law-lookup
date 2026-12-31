import type { ListingStatus, Language } from '@/data/legalDocuments';

export interface RecognitionResult {
  scientificName: string;
  commonNames: { vi: string | null; en: string | null };
  similarity: number;
  images: { url: string; attribution: string; source?: string | null }[];
  laws: {
    id: string;
    name: Record<Language, string>;
    url: string;
    entries: {
      listedName: string;
      note: string;
      statuses: ListingStatus[];
      categories: { id: string; name: Record<Language, string> }[];
    }[];
  }[];
}
