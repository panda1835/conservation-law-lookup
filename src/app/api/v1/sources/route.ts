import { LEGAL_DOCUMENTS, documentsById, getLegalDocumentStatuses } from "@/data/legalDocuments";
import { apiResponse } from "../response";

export function GET() {
  const statuses = getLegalDocumentStatuses();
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
    expiresOn: source.expiresOn ?? null,
    legalStatus: statuses.get(source.id) ?? null,
    supersedes: (source.supersedes ?? []).flatMap((id) => {
      const superseded = documentsById.get(id);
      return superseded ? [superseded.slug] : [];
    }),
    lastUpdatedOn: source.lastUpdatedOn ?? null,
    categories: source.categories,
  }));
  const response = apiResponse({ data });
  response.headers.set("Cache-Control", "no-cache");
  return response;
}
