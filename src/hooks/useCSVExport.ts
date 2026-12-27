import { useMemo } from "react";
import { documentsById, type Language } from "@/data/legalDocuments";
import { getSpeciesLawEntries } from "@/utils/species";
import type {
  TaxonomicDetails,
  TranslationFunction,
  ExtendedSpecies,
} from "@/types/species";

interface UseCSVExportProps {
  filteredData: ExtendedSpecies[];
  selectedDocuments: string[];
  showTaxonomicDetails: TaxonomicDetails;
  locale: string;
  t: TranslationFunction;
}

export const useCSVExport = ({
  filteredData,
  selectedDocuments,
  showTaxonomicDetails,
  locale,
  t,
}: UseCSVExportProps) => {
  const exportToCSV = useMemo(
    () => () => {
      if (filteredData.length === 0) return;

      // Create CSV headers
      const headers = [
        t("table.scientificName"),
        t("table.commonName"),
        t("table.note"),
      ];

      // Add taxonomic headers if enabled
      if (showTaxonomicDetails.kingdom) {
        headers.push(t("table.kingdomLatin"), t("table.kingdomVietnamese"));
      }
      if (showTaxonomicDetails.phylum) {
        headers.push(t("table.phylumLatin"), t("table.phylumVietnamese"));
      }
      if (showTaxonomicDetails.class) {
        headers.push(t("table.classLatin"), t("table.classVietnamese"));
      }
      if (showTaxonomicDetails.order) {
        headers.push(t("table.orderLatin"), t("table.orderVietnamese"));
      }
      if (showTaxonomicDetails.family) {
        headers.push(t("table.familyLatin"), t("table.familyVietnamese"));
      }

      const language = locale as Language;
      const documents = selectedDocuments.flatMap((id) => {
        const doc = documentsById.get(id);
        return doc ? [doc] : [];
      });
      for (const doc of documents) {
        for (const category of doc.categories) {
          headers.push(`"${doc.shortName[language]} - ${category.name[language]}"`);
        }
      }

      // Create CSV rows
      const csvRows = [headers.join(",")];

      filteredData.forEach((species) => {
        const row = [
          `"${species.scientific_name.value}${
            species.scientific_name.note
              ? ` (${species.scientific_name.note})`
              : ""
          }"`,
          `"${species.common_name.value}${
            species.common_name.note ? ` (${species.common_name.note})` : ""
          }"`,
          `"${species.note || ""}"`,
        ];

        // Add taxonomic data
        if (showTaxonomicDetails.kingdom) {
          row.push(
            `"${species.kingdom_latin || ""}"`,
            `"${species.kingdom_vi || ""}"`
          );
        }
        if (showTaxonomicDetails.phylum) {
          row.push(
            `"${species.phylum_latin || ""}"`,
            `"${species.phylum_vi || ""}"`
          );
        }
        if (showTaxonomicDetails.class) {
          row.push(`"${species.class_latin}"`, `"${species.class_vi}"`);
        }
        if (showTaxonomicDetails.order) {
          row.push(`"${species.order_latin}"`, `"${species.order_vi}"`);
        }
        if (showTaxonomicDetails.family) {
          row.push(`"${species.family_latin}"`, `"${species.family_vi}"`);
        }

        for (const doc of documents) {
          for (const category of doc.categories) {
            const status = getSpeciesLawEntries(species, doc.id, category.id, language)
              .map(({ value, note }) => note ? `${value} (${note})` : value)
              .join(" / ");
            row.push(`"${status.replaceAll('"', '""')}"`);
          }
        }

        csvRows.push(row.join(","));
      });

      // Create and download CSV file
      const csvContent = csvRows.join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");

      if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute(
          "download",
          `${t("table.exportFileName")}-${
            new Date().toISOString().split("T")[0]
          }.csv`
        );
        link.style.visibility = "hidden";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }
    },
    [
      filteredData,
      selectedDocuments,
      showTaxonomicDetails,
      locale,
      t,
    ]
  );

  return { exportToCSV };
};
