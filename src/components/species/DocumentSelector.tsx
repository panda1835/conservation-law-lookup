"use client";

import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { getDocumentGroups, type Language } from "@/data/legalDocuments";
import type { TranslationFunction } from "@/types/species";

interface DocumentSelectorProps {
  selectedDocuments: string[];
  handleDocumentChange: (docId: string, checked: boolean) => void;
  locale: string;
  t: TranslationFunction;
}

export const DocumentSelector = ({
  selectedDocuments,
  handleDocumentChange,
  locale,
  t,
}: DocumentSelectorProps) => {
  const formatDate = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeZone: "UTC",
    }).format(new Date(date));

  const groups = getDocumentGroups();

  return (
    <div className="space-y-6">
      <Label className="text-base font-semibold mb-3">
        {t("controls.legalDocuments")}
      </Label>
      {groups.map(({ label, documents }) => {
        if (documents.length === 0) return null;

        return (
          <fieldset key={label ?? "upcoming"} className="space-y-2">
            {label && <legend className="mb-2 text-sm font-semibold">{t(`lookup.${label}`)}</legend>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 space-y-2 md:space-y-0">
              {documents.map((doc) => (
                <div key={doc.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={doc.id}
                    checked={selectedDocuments.includes(doc.id)}
                    onCheckedChange={(checked) =>
                      handleDocumentChange(doc.id, checked as boolean)
                    }
                  />
                  <Label
                    htmlFor={doc.id}
                    className="block text-sm font-medium leading-snug peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                  >
                    {doc.speciesGroup
                      ? `${doc.shortName[locale as Language]} · ${doc.speciesGroup[locale as Language]}`
                      : doc.name[locale as Language].split(":")[0]} ({doc.kind === "treaty"
                      ? new Set(doc.listings.map((listing) => listing.taxonId)).size
                      : doc.listings.length}{" "}
                    {t("results.species")})
                    {doc.effectiveOn && label === null && (
                      <span className="mt-1 block text-xs font-normal text-muted-foreground">
                        {t("lookup.legalUpcoming", { date: formatDate(doc.effectiveOn) })}
                      </span>
                    )}
                    {doc.lastUpdatedOn && (
                      <span className="mt-1 block text-xs font-normal text-muted-foreground">
                        {t("lookup.dataLastUpdated", {
                          date: formatDate(doc.lastUpdatedOn),
                        })}
                      </span>
                    )}
                  </Label>
                </div>
              ))}
            </div>
          </fieldset>
        );
      })}
    </div>
  );
};
