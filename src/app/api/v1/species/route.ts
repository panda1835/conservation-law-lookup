import { LEGAL_DOCUMENTS } from "@/data/legalDocuments";
import { searchSpecies } from "../catalog";
import { apiResponse } from "../response";

const sourceIds = new Set(LEGAL_DOCUMENTS.map(({ slug }) => slug));

function positiveInteger(value: string | null, fallback: number, max: number) {
  if (value === null) return fallback;
  if (!/^\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 1 && number <= max ? number : null;
}

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query = params.get("q")?.trim() ?? "";
  const source = params.get("source");
  const status = params.get("status");
  const page = positiveInteger(params.get("page"), 1, Number.MAX_SAFE_INTEGER);
  const limit = positiveInteger(params.get("limit"), 25, 100);

  if (page === null || limit === null) {
    return apiResponse({ error: "page must be a positive integer and limit must be between 1 and 100." }, 400);
  }
  if (source !== null && !sourceIds.has(source)) {
    return apiResponse({ error: "Unknown source. Use an ID from /api/v1/sources." }, 400);
  }
  if (query.length > 200) {
    return apiResponse({ error: "q must be at most 200 characters." }, 400);
  }

  const results = searchSpecies(query, source, status);
  const total = results.length;
  const totalPages = Math.ceil(total / limit);
  const start = page <= totalPages ? (page - 1) * limit : total;

  return apiResponse({
    data: results.slice(start, start + limit),
    pagination: { page, limit, total, totalPages },
  });
}
