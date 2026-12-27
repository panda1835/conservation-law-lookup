"use client";

import { useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Footer } from "@/components/home/Footer";
import { SpeciesControls } from "@/components/species/SpeciesControls";
import { SpeciesTable } from "@/components/species/SpeciesTable";
import ChuThich from "@/components/home/ChuThich";
import { useSpeciesData } from "@/hooks/useSpeciesData";
import { useCSVExport } from "@/hooks/useCSVExport";
import { documentsById, type Language } from "@/data/legalDocuments";
import type { TaxonomicDetails } from "@/types/species";

export default function Home() {
  const t = useTranslations();
  const locale = useLocale();
  const [selectedDocuments, setSelectedDocuments] = useState<string[]>([
    "vnredlist",
    "tt85",
  ]);
  const cites = documentsById.get("cites");
  const [searchTerm, setSearchTerm] = useState("");
  const [showTaxonomicDetails, setShowTaxonomicDetails] =
    useState<TaxonomicDetails>({
      kingdom: false,
      phylum: false,
      class: false,
      order: false,
      family: false,
    });

  // Use custom hooks for data processing
  const { filteredData } = useSpeciesData({
    selectedDocuments,
    searchTerm,
  });

  // Use custom hook for CSV export
  const { exportToCSV } = useCSVExport({
    filteredData,
    selectedDocuments,
      showTaxonomicDetails,
    locale,
    t,
  });

  const handleDocumentChange = (docId: string, checked: boolean) => {
    if (checked) {
      setSelectedDocuments((prev) => [...prev, docId]);
    } else {
      setSelectedDocuments((prev) => prev.filter((id) => id !== docId));
    }
  };

  return (
    <>
      {/* Controls */}
      <SpeciesControls
        selectedDocuments={selectedDocuments}
        handleDocumentChange={handleDocumentChange}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        showTaxonomicDetails={showTaxonomicDetails}
        setShowTaxonomicDetails={setShowTaxonomicDetails}
        locale={locale}
        t={t}
      />

      {selectedDocuments.includes("cites") && cites && (
        <p className="mb-3 text-sm text-muted-foreground">
          {cites.description?.[locale as Language]}{" "}
          <a className="underline" href={cites.url}>
            {t("legalDocuments.openOfficialDocument")}
          </a>
        </p>
      )}

      {/* Data Table */}
      <SpeciesTable
        filteredData={filteredData}
        selectedDocuments={selectedDocuments}
        showTaxonomicDetails={showTaxonomicDetails}
        searchTerm={searchTerm}
        locale={locale}
        t={t}
        onExportCSV={exportToCSV}
      />

      {/* Legal Documents Reference */}
      <ChuThich selectedDocuments={selectedDocuments} />

      {/* Footer */}
      <Footer />
    </>
  );
}
