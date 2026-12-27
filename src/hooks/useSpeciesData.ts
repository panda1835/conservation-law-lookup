"use client";

import { useMemo } from "react";
import {
  LEGAL_DOCUMENTS,
  documentsById,
  speciesForListing,
  type Listing,
  type ListingStatus,
} from "@/data/legalDocuments";
import type { ExtendedSpecies } from "@/types/species";

interface UseSpeciesDataProps {
  selectedDocuments: string[];
  searchTerm: string;
}

export const useSpeciesData = ({
  selectedDocuments,
  searchTerm,
}: UseSpeciesDataProps) => {
  const combinedData = useMemo(() => {
    const selected = LEGAL_DOCUMENTS.filter((doc) =>
      selectedDocuments.includes(doc.id)
    );
    const newestFirst = selected.sort((a, b) =>
      (b.issuedOn ?? "").localeCompare(a.issuedOn ?? "")
    );
    const listingsByTaxon = new Map<string, Map<string, Listing[]>>();

    for (const doc of newestFirst) {
      for (const listing of doc.listings) {
        let byDocument = listingsByTaxon.get(listing.taxonId);
        if (!byDocument) {
          byDocument = new Map();
          listingsByTaxon.set(listing.taxonId, byDocument);
        }
        const listings = byDocument.get(doc.id);
        if (listings) {
          listings.push(listing);
        } else {
          byDocument.set(doc.id, [listing]);
        }
      }
    }

    const result: ExtendedSpecies[] = [];
    for (const byDocument of listingsByTaxon.values()) {
      const [primaryDocId, primaryListings] = byDocument.entries().next().value!;
      if (byDocument.size === 1 && documentsById.get(primaryDocId)?.kind !== "treaty") {
        for (const listing of primaryListings) {
          result.push({
            ...speciesForListing(listing),
            statusesByDocument: { [primaryDocId]: listing.statuses },
          });
        }
        continue;
      }

      const statusesByDocument: Record<string, ListingStatus[]> = {};
      for (const [docId, listings] of byDocument) {
        statusesByDocument[docId] = listings.flatMap((listing) => listing.statuses);
      }
      result.push({ ...speciesForListing(primaryListings[0]), statusesByDocument });
    }

    return result.sort((a, b) =>
      a.scientific_name.value.localeCompare(b.scientific_name.value)
    );
  }, [selectedDocuments]);

  // Filter data based on search term
  const filteredData = useMemo(() => {
    if (!searchTerm) return combinedData;

    const searchLower = searchTerm.toLowerCase();
    return combinedData.filter(
      (species) =>
        species.scientific_name.value.toLowerCase().includes(searchLower) ||
        species.scientific_name.note.toLowerCase().includes(searchLower) ||
        species.common_name.value.toLowerCase().includes(searchLower) ||
        species.common_name.note.toLowerCase().includes(searchLower) ||
        species.note?.toLowerCase().includes(searchLower) ||
        species.class_vi.toLowerCase().includes(searchLower) ||
        species.order_vi.toLowerCase().includes(searchLower) ||
        species.family_vi.toLowerCase().includes(searchLower)
    );
  }, [combinedData, searchTerm]);

  return {
    combinedData,
    filteredData,
  };
};
