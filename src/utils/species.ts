import { normalizeScientificName } from "@/lib/utils";
import imagesData from "@/lib/images.json";
import type { Language, ListingStatus } from "@/data/legalDocuments";
import type { ExtendedSpecies } from "@/types/species";

export const getSpeciesImages = (scientificName: string) => {
  const normalizedName = normalizeScientificName(scientificName);
  const images = imagesData as Record<
    string,
    Array<{ image_url: string; attribute: string; source?: string }>
  >;
  return images[normalizedName] || [];
};

export function getSpeciesLawEntries(
  species: ExtendedSpecies,
  docId: string,
  categoryId: string,
  locale: Language = "vi"
) {
  const entries = species.statusesByDocument[docId] ?? [];
  const unique = new Map<string, { value: string; note: string }>();
  for (const { categoryId: id, code, condition, listedTaxon, url, harvest } of entries) {
    if (id === categoryId && code) {
      const restriction = harvest ? formatHarvestRestrictions(harvest, locale) : condition ?? url ?? "";
      const listedAs = locale === "vi" ? "Mục liệt kê theo nhóm" : "Higher-taxon entry";
      const note = listedTaxon
        ? [`${listedAs} · ${listedTaxon}`, restriction].filter(Boolean).join(" ")
        : restriction;
      const value = docId === "cites" ? `CITES ${code}` : code;
      const entry = { value, note };
      unique.set(JSON.stringify([entry.value, entry.note]), entry);
    }
  }
  return [...unique.values()];
}

export function formatHarvestRestrictions(
  harvest: NonNullable<ListingStatus["harvest"]>,
  locale: Language
) {
  const { closedSeason, minimumSizeCm, sizeMarker } = harvest;
  const labels = locale === "vi"
    ? { season: "Cấm khai thác (ngày/tháng)", invalidDate: "ngày không hợp lệ trong văn bản", minimum: "Kích thước tối thiểu" }
    : { season: "Closed season (day/month)", invalidDate: "invalid date as printed", minimum: "Minimum size" };
  const parts = [];
  if (closedSeason) {
    const detail = closedSeason.includes("31/9") ? ` (${labels.invalidDate})` : "";
    parts.push(`${labels.season} ${closedSeason}${detail}`);
  }
  if (minimumSizeCm !== undefined) {
    parts.push(`${labels.minimum} ≥ ${minimumSizeCm} cm${sizeMarker ?? ""}`);
  }
  return parts.join(" · ");
}
