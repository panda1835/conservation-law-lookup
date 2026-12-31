import { LEGAL_DOCUMENTS, getLegalDocumentStatuses } from '@/data/legalDocuments';
import taxa from '@/lib/species_master.json';
import { getSpeciesDetails } from '@/app/api/v1/catalog';
import type { RecognitionResult } from '@/types/recognition';

function cleanName(name: string) {
  return name.replace(/\s*\([^)]*\)/g, '').trim();
}

export function recognitionDetails(scientificName: string, similarity: number): RecognitionResult | null {
  const exact = taxa.filter((taxon) => cleanName(taxon.scientific_name.value) === scientificName);
  const parents = exact.length ? exact : taxa.filter((taxon) =>
    cleanName(taxon.scientific_name.value).split(/\s+/).slice(0, 2).join(' ') === scientificName,
  );
  if (!parents.length) return null;
  const details = parents.flatMap((taxon) => {
    const detail = getSpeciesDetails(taxon.id);
    return detail ? [detail] : [];
  });
  const statuses = getLegalDocumentStatuses();
  const ids = new Set(parents.map((taxon) => taxon.id));
  const ranks = new Set(parents.flatMap((taxon) => [
    taxon.kingdom_latin, taxon.phylum_latin, taxon.class_latin,
    taxon.order_latin, taxon.family_latin, scientificName.split(' ')[0],
  ]).filter(Boolean).map((name) => name.toLowerCase()));
  const groups = new Set(taxa.filter((taxon) => {
    if (!("kind" in taxon) || taxon.kind !== 'taxon-group') return false;
    const name = cleanName(taxon.scientific_name.value);
    const groupNames = [...name.matchAll(/([A-Za-z]+)\s+spp\./g)].map((match) => match[1]);
    return (groupNames.length ? groupNames : [name]).some((group) => ranks.has(group.toLowerCase()));
  }).map((taxon) => taxon.id));
  const laws = LEGAL_DOCUMENTS.flatMap((doc) => {
    if (doc.kind === 'legal' && statuses.get(doc.id) !== 'in_force') return [];
    const direct = doc.listings.filter((listing) => ids.has(listing.taxonId));
    const directCategories = new Set(direct.flatMap((listing) => listing.statuses.map((status) => status.categoryId)));
    const inherited = doc.listings.filter((listing) => groups.has(listing.taxonId)).flatMap((listing) => {
      const statuses = listing.statuses.filter((status) => !directCategories.has(status.categoryId));
      return statuses.length ? [{ ...listing, statuses }] : [];
    });
    const entries = [...direct, ...inherited].map((listing) => ({
      listedName: listing.publishedName ?? taxa.find((taxon) => taxon.id === listing.taxonId)!.scientific_name.value,
      note: [listing.note, taxa.find((taxon) => taxon.id === listing.taxonId)?.scientific_name.note].filter(Boolean).join(' · '),
      statuses: listing.statuses,
      categories: doc.categories.map(({ id, name }) => ({ id, name })),
    }));
    return entries.length ? [{ id: doc.id, name: doc.id.startsWith('tt') ? { vi: `${doc.shortName.vi}/TT-BNNMT`, en: `${doc.shortName.en}/TT-BNNMT` } : doc.shortName, url: doc.url, entries }] : [];
  });
  const images = new Map(details.flatMap((detail) => detail.images).map((image) => [image.url, image]));
  return {
    scientificName,
    similarity,
    commonNames: details[0]?.commonNames ?? { vi: null, en: null },
    images: [...images.values()],
    laws,
  };
}
