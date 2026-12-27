import { LEGAL_DOCUMENTS } from "@/data/legalDocuments";
import { apiResponse } from "../response";

export function GET() {
  const data = LEGAL_DOCUMENTS.map((source) => ({
    id: source.slug,
    kind: source.kind,
    name: source.name,
    shortName: source.shortName,
    speciesGroup: source.speciesGroup,
    description: source.description,
    url: source.url,
    issuedOn: source.issuedOn ?? null,
    effectiveOn: source.effectiveOn ?? null,
    lastUpdatedOn: source.lastUpdatedOn ?? null,
    categories: source.categories,
  }));
  return apiResponse({ data });
}
