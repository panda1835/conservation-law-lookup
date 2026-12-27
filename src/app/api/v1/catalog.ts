import {
  LEGAL_DOCUMENTS,
  getCatalogSpecies,
  type Listing,
  type Species,
} from "@/data/legalDocuments";
import { getSpeciesImages } from "@/utils/species";

interface SourceListing {
  sourceId: string;
  listing: Listing;
  publishedNames: string[];
}

function normalizeSearch(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
    .replace(/đ/g, "d").trim().replace(/\s+/g, " ");
}

function namesForSearch(...names: (string | undefined)[]) {
  return names.filter((name): name is string => Boolean(name)).map(normalizeSearch);
}

const listingsBySpecies = new Map<string, SourceListing[]>();
for (const source of LEGAL_DOCUMENTS) {
  for (const listing of source.listings) {
    const entry = {
      sourceId: source.slug,
      listing,
      publishedNames: namesForSearch(
        listing.publishedName, listing.publishedCommonName, listing.sourceScientificName,
      ),
    };
    const entries = listingsBySpecies.get(listing.taxonId);
    if (entries) entries.push(entry);
    else listingsBySpecies.set(listing.taxonId, [entry]);
  }
}

function summarize(species: Species, listings: SourceListing[]) {
  return {
    id: species.species_id,
    scientificName: species.scientific_name.value,
    commonNames: {
      vi: species.common_name.value || null,
      en: species.common_name_en?.value || null,
    },
    sourceIds: [...new Set(listings.map(({ sourceId }) => sourceId))],
  };
}

const speciesIndex = Array.from(listingsBySpecies, ([id, listings]) => {
  const species = getCatalogSpecies(id);
  if (!species) throw new Error(`Unknown species ${id} in source listings`);

  return {
    species,
    listings,
    names: namesForSearch(
      species.scientific_name.value,
      species.common_name.value,
      species.common_name_en?.value,
      ...(species.aliases?.common_name ?? []),
      ...(species.aliases?.common_name_en ?? []),
    ),
  };
}).sort((a, b) =>
  a.species.scientific_name.value.localeCompare(b.species.scientific_name.value, "en")
  || a.species.species_id.localeCompare(b.species.species_id, "en"),
);

export function searchSpecies(query: string, sourceId: string | null, status: string | null) {
  const nameQuery = normalizeSearch(query);
  const statusCode = status?.trim().toUpperCase();

  return speciesIndex.flatMap(({ species, listings, names }) => {
    const matchingListings = listings.filter(({ sourceId: id, listing }) =>
      (!sourceId || id === sourceId) &&
      (!statusCode || listing.statuses.some(({ code }) => code?.toUpperCase() === statusCode)),
    );
    if (!matchingListings.length) return [];
    const matchesName = names.some((name) => name.includes(nameQuery)) ||
      matchingListings.some(({ publishedNames }) =>
        publishedNames.some((name) => name.includes(nameQuery)),
      );
    return !nameQuery || matchesName ? [summarize(species, matchingListings)] : [];
  });
}

export function getSpeciesDetails(id: string) {
  const species = getCatalogSpecies(id);
  if (!species) return null;

  const entries = listingsBySpecies.get(id) ?? [];
  const names = new Set([species.scientific_name.value]);
  for (const { listing } of entries) {
    if (listing.publishedName) names.add(listing.publishedName);
  }
  const images = new Map<string, ReturnType<typeof getSpeciesImages>[number]>();
  for (const name of names) {
    for (const image of getSpeciesImages(name)) {
      if (!images.has(image.image_url)) images.set(image.image_url, image);
    }
  }

  return {
    ...summarize(species, entries),
    nameNotes: {
      scientific: species.scientific_name.note,
      vi: species.common_name.note,
      en: species.common_name_en?.note ?? "",
    },
    aliases: {
      vi: species.aliases?.common_name ?? [],
      en: species.aliases?.common_name_en ?? [],
    },
    taxonomy: {
      kingdom: { latin: species.kingdom_latin, vi: species.kingdom_vi },
      phylum: { latin: species.phylum_latin, vi: species.phylum_vi },
      class: { latin: species.class_latin, vi: species.class_vi },
      order: { latin: species.order_latin, vi: species.order_vi },
      family: { latin: species.family_latin, vi: species.family_vi },
    },
    note: species.note,
    listings: entries.map(({ sourceId, listing }) => ({
      sourceId,
      id: listing.id,
      publishedName: listing.publishedName,
      publishedCommonName: listing.publishedCommonName,
      sourceScientificName: listing.sourceScientificName,
      note: listing.note,
      reference: listing.reference,
      assessment: listing.assessment,
      statuses: listing.statuses,
    })),
    images: [...images.values()].map(({ image_url, attribute, source }) => ({
      url: image_url,
      attribution: attribute,
      source: source || null,
    })),
  };
}
