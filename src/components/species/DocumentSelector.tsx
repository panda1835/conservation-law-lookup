"use client";

import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { BookText } from "lucide-react";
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

  const documentGroups = getDocumentGroups();
  const upcomingDocuments = documentGroups.find((group) => group.label === null)?.documents ?? [];
  const upcomingIds = new Set(upcomingDocuments.map((doc) => doc.id));
  const groups = documentGroups
    .filter((group) => group.label !== null)
    .map((group) => group.label === "legalInForce"
      ? { ...group, documents: [...group.documents, ...upcomingDocuments] }
      : group);

  return (
    <div className="space-y-6">
      <Label className="flex items-center gap-2 text-lg font-semibold mb-3">
        <BookText className="size-5 shrink-0" aria-hidden="true" />
        {t("controls.legalDocuments")}
      </Label>
      {groups.map(({ label, documents }) => {
        if (documents.length === 0) return null;

        return (
          <fieldset key={label ?? "upcoming"} className="space-y-2">
            {label && <legend className="mb-2 text-sm font-semibold">{t(`lookup.${label}`)}</legend>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {documents.map((doc) => (
                <div key={doc.id} className="flex items-start space-x-2">
                  <Checkbox
                    className="mt-0.5"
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
                    {doc.effectiveOn && upcomingIds.has(doc.id) && (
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
