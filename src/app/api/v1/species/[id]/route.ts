import { getSpeciesDetails } from "../../catalog";
import { apiResponse } from "../../response";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = getSpeciesDetails(id);
  return data ? apiResponse({ data }) : apiResponse({ error: "Species not found." }, 404);
}
