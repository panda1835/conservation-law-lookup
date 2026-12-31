"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { PhotoRecognition } from "@/components/recognition/PhotoRecognition";
import { Footer } from "@/components/home/Footer";
import { SpeciesControls } from "@/components/species/SpeciesControls";
import { SpeciesTable } from "@/components/species/SpeciesTable";
import ChuThich from "@/components/home/ChuThich";
import { useSpeciesData } from "@/hooks/useSpeciesData";
import { useCSVExport } from "@/hooks/useCSVExport";
import { LEGAL_DOCUMENTS, documentsById, type Language } from "@/data/legalDocuments";
import type { TaxonomicDetails } from "@/types/species";

const sourceSlugs = new Map(LEGAL_DOCUMENTS.map(({ id, slug }) => [id, slug]));
const sourceIdsBySlug = new Map([...sourceSlugs].map(([id, slug]) => [slug, id]));

function writeSources(sources: string, replace: boolean) {
  const url = new URL(window.location.href);
  if (url.searchParams.get("sources") === sources) return;

  url.searchParams.set("sources", sources);
  if (replace) window.history.replaceState(null, "", url);
  else window.history.pushState(null, "", url);
}

export default function Home() {
  return <Suspense><Lookup /></Suspense>;
}

function Lookup() {
  const t = useTranslations();
  const locale = useLocale();
  const sources = useSearchParams().get("sources");
  const selectedDocuments = useMemo(() => {
    if (sources === null) return ["tt85"];
    const ids = sources.split(",").map((slug) => sourceIdsBySlug.get(slug) ?? slug);
    return [...new Set(ids.filter((id) => documentsById.has(id)))];
  }, [sources]);
  const canonicalSources = selectedDocuments.map((id) => sourceSlugs.get(id)).join(",");

  useEffect(() => {
    if (sources !== canonicalSources) writeSources(canonicalSources, true);
  }, [sources, canonicalSources]);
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
    const next = checked
      ? [...new Set([...selectedDocuments, docId])]
      : selectedDocuments.filter((id) => id !== docId);
    writeSources(next.map((id) => sourceSlugs.get(id)).join(","), false);
  };

  return (
    <>
      <PhotoRecognition />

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
