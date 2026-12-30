import nd06Data from "@/lib/nd06_2019.json";
import nd64Data from "@/lib/nd64_2019.json";
import nd84Data from "@/lib/nd84_2021.json";
import nd160Data from "@/lib/nd160_2013.json";
import tt27Data from "@/lib/tt27_2025.json";
import tt85Data from "@/lib/tt85_2025.json";
import tt88Data from "@/lib/tt88_2025.json";
import investmentData from "@/lib/luat143_2025.json";
import tt47Data from "@/lib/tt47_2026.json";
import tt66Data from "@/lib/tt66_2026.json";
import iucnData from "@/lib/iucn_status.json";
import vnredlistData from "@/lib/vnredlist_status.json";
import speciesMasterData from "@/lib/species_master.json";
import citesData from "@/lib/cites_listings.json";
import sources from "@/lib/sources.json";

export type Language = "vi" | "en";
type LocalizedName = Record<Language, string>;

export interface ListingStatus {
  categoryId: string;
  code: string | null;
  condition?: string;
  listedTaxon?: string;
  url?: string;
  harvest?: {
    closedSeason?: string;
    minimumSizeCm?: number;
    sizeMarker?: string;
  };
}

export interface Listing {
  id: string;
  taxonId: string;
  publishedName?: string;
  publishedCommonName?: string;
  sourceScientificName?: string;
  note?: string;
  assessment?: {
    assessmentId?: number;
    sisId?: number;
    year?: string;
    scientificName?: string;
    scope?: string;
  };
  reference?: {
    appendix: string;
    section: string;
    number: number | string;
    page: number;
    part?: number;
  };
  statuses: ListingStatus[];
}

export interface Species {
  species_id: string;
  scientific_name: {
    value: string;
    note: string;
  };
  common_name: {
    value: string;
    note: string;
  };
  common_name_en?: {
    value: string;
    note: string;
  };
  kingdom_latin: string;
  kingdom_vi: string;
  phylum_latin: string;
  phylum_vi: string;
  class_latin: string;
  class_vi: string;
  order_latin: string;
  order_vi: string;
  family_latin: string;
  family_vi: string;
  note: string;
  aliases?: {
    common_name?: string[];
    common_name_en?: string[];
  };
}

interface SourceCategory {
  id: string;
  name: LocalizedName;
  codes: string[];
}

interface LegalDocument {
  id: string;
  slug: string;
  kind: string;
  name: LocalizedName;
  shortName: LocalizedName;
  speciesGroup?: LocalizedName;
  categories: SourceCategory[];
  listings: Listing[];
  url: string;
  issuedOn?: string;
  effectiveOn?: string;
  expiresOn?: string;
  supersedes?: string[];
  lastUpdatedOn?: string;
  description?: LocalizedName;
}

const listingFiles: Record<string, Listing[]> = {
  "nd06_2019.json": nd06Data,
  "nd64_2019.json": nd64Data,
  "nd84_2021.json": nd84Data,
  "nd160_2013.json": nd160Data,
  "tt27_2025.json": tt27Data,
  "tt85_2025.json": tt85Data,
  "tt88_2025.json": tt88Data,
  "luat143_2025.json": investmentData,
  "tt47_2026.json": tt47Data,
  "tt66_2026.json": tt66Data,
  "iucn_status.json": iucnData,
  "vnredlist_status.json": vnredlistData,
  "cites_listings.json": citesData,
};

const taxa = new Map(speciesMasterData.map(({ id, ...taxon }) => [id, taxon]));

export function getCatalogSpecies(id: string): Species | undefined {
  const taxon = taxa.get(id);
  return taxon && { ...taxon, species_id: id };
}

export function speciesForListing(listing: Listing): Species {
  const taxon = getCatalogSpecies(listing.taxonId);
  if (!taxon) {
    throw new Error(`Unknown taxon ${listing.taxonId} in listing ${listing.id}`);
  }

  return {
    ...taxon,
    scientific_name: {
      ...taxon.scientific_name,
      value: listing.publishedName ?? taxon.scientific_name.value,
    },
    common_name: listing.publishedCommonName
      ? { value: listing.publishedCommonName, note: "" }
      : taxon.common_name,
    note: listing.note ?? taxon.note,
  };
}

export const LEGAL_DOCUMENTS: LegalDocument[] = sources
  .filter((source) => !("enabled" in source) || source.enabled !== false)
  .map((source) => {
    const listings = listingFiles[source.listingFile];
    if (!listings) {
      throw new Error(`Missing listings for source ${source.id}`);
    }
    const slug = source.kind === "legal" && "issuedOn" in source && source.issuedOn
      ? `${source.id}-${source.issuedOn.slice(0, 4)}`
      : source.id;
    return { ...source, slug, listings };
  });

export const documentsById = new Map(LEGAL_DOCUMENTS.map((doc) => [doc.id, doc]));

type LegalStatus = "expired" | "in_force" | "upcoming";

export function getLegalDocumentStatuses(asOf = new Date()) {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(asOf);
  const legalDocuments = LEGAL_DOCUMENTS.filter((doc) => doc.kind === "legal");
  const superseded = new Set(legalDocuments.flatMap((doc) =>
    doc.effectiveOn && doc.effectiveOn <= today ? (doc.supersedes ?? []) : []
  ));

  return new Map<string, LegalStatus>(legalDocuments.map((doc) => {
    if (superseded.has(doc.id) || (doc.expiresOn && doc.expiresOn <= today)) {
      return [doc.id, "expired"];
    }
    if (doc.effectiveOn && doc.effectiveOn > today) {
      return [doc.id, "upcoming"];
    }
    return [doc.id, "in_force"];
  }));
}

export function getDocumentGroups() {
  const statuses = getLegalDocumentStatuses();
  return [
    { label: "legalExpired", documents: LEGAL_DOCUMENTS.filter((doc) => statuses.get(doc.id) === "expired") },
    { label: "legalInForce", documents: LEGAL_DOCUMENTS.filter((doc) => statuses.get(doc.id) === "in_force") },
    { label: null, documents: LEGAL_DOCUMENTS.filter((doc) => statuses.get(doc.id) === "upcoming") },
    { label: "treaty", documents: LEGAL_DOCUMENTS.filter((doc) => doc.kind === "treaty") },
    { label: "assessment", documents: LEGAL_DOCUMENTS.filter((doc) => doc.kind === "assessment") },
  ];
}
