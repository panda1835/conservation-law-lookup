"use client";

import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { DocumentSelector } from "./DocumentSelector";
import { SearchInput } from "./SearchInput";
import type { TranslationFunction } from "@/types/species";

interface SpeciesControlsProps {
  selectedDocuments: string[];
  handleDocumentChange: (docId: string, checked: boolean) => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  locale: string;
  t: TranslationFunction;
}

export const SpeciesControls = ({
  selectedDocuments,
  handleDocumentChange,
  searchTerm,
  setSearchTerm,
  locale,
  t,
}: SpeciesControlsProps) => (
  <Card>
    <CardContent className="space-y-4">
      {/* Legal Document Selection */}
      <DocumentSelector
        selectedDocuments={selectedDocuments}
        handleDocumentChange={handleDocumentChange}
        locale={locale}
        t={t}
      />

      <Separator />

      {/* Search */}
      <SearchInput
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        t={t}
      />

    </CardContent>
  </Card>
);
