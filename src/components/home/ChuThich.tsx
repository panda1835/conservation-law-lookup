"use client";

import { useTranslations, useLocale } from "next-intl";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BookOpen, ExternalLink, ListFilter } from "lucide-react";
import { getDocumentGroups } from "@/data/legalDocuments";

interface ChuThichProps {
  selectedDocuments?: string[];
}

export default function ChuThich({ selectedDocuments = [] }: ChuThichProps) {
  const t = useTranslations();
  const locale = useLocale() as "vi" | "en";

  const showIUCNLegend =
    selectedDocuments.includes("iucn") ||
    selectedDocuments.includes("vnredlist");

  const iucnCategories = [
    { code: "EX", color: "bg-black text-white" },
    { code: "EW", color: "bg-black text-white" },
    { code: "CR", color: "bg-red-700 text-white" },
    { code: "EN", color: "bg-orange-600 text-white" },
    { code: "VU", color: "bg-yellow-600 text-white" },
    { code: "NT", color: "bg-yellow-400 text-black" },
    { code: "LC", color: "bg-green-600 text-white" },
    { code: "DD", color: "bg-gray-500 text-white" },
    { code: "NE", color: "bg-gray-300 text-black" },
    { code: "NA", color: "bg-gray-300 text-black" },
  ];

  return (
    <>
      {showIUCNLegend && (
        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg leading-7">
              <ListFilter className="size-5 shrink-0" aria-hidden="true" />
              {t("iucnLegend.title")}
            </CardTitle>
            <CardDescription>{t("iucnLegend.description")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {iucnCategories.map((category) => (
                <div
                  key={category.code}
                  className="flex items-center gap-2 p-2 border rounded hover:bg-muted/50 transition-colors"
                >
                  <Badge
                    className={`${category.color} text-xs px-2 py-1 min-w-[40px] justify-center`}
                  >
                    {category.code}
                  </Badge>
                  <span className="text-sm">
                    {t(`iucnCategories.${category.code}`)}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card className="mt-8 gap-2" role="region" aria-labelledby="reference-documents">
        <CardHeader>
          <h2 id="reference-documents" className="flex items-center gap-2 text-lg font-semibold">
            <BookOpen className="size-5 shrink-0" aria-hidden="true" />
            {t("legalDocuments.title")}
          </h2>
        </CardHeader>
        <CardContent className="space-y-4">
          {getDocumentGroups().map(({ label, documents }) => {
            if (documents.length === 0) return null;

            return (
              <div key={label ?? "upcoming"}>
                {label && <h3 className="mb-2 text-sm font-semibold">{t(`lookup.${label}`)}</h3>}
                <ul className="list-disc space-y-2 pl-5 text-sm">
                  {documents.map((doc) => {
                    const [title, ...descriptionParts] = doc.name[locale].split(": ");
                    const description = descriptionParts.join(": ");

                    return (
                      <li key={doc.id}>
                        <a
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 underline underline-offset-2 dark:text-blue-400"
                        >
                          {title}
                          <ExternalLink aria-hidden="true" className="ml-1 inline size-3" />
                          <span className="sr-only"> {t("lookup.opensInNewTab")}</span>
                        </a>
                        {description && <>: {description}</>}
                        {doc.lastUpdatedOn && (
                          <p className="text-xs text-muted-foreground">
                            {t("lookup.dataLastUpdated", {
                              date: new Intl.DateTimeFormat(locale, {
                                dateStyle: "medium",
                                timeZone: "UTC",
                              }).format(new Date(doc.lastUpdatedOn)),
                            })}
                          </p>
                        )}
                        {doc.description?.[locale] && (
                          <p className="text-xs text-muted-foreground">{doc.description[locale]}</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
          <p className="text-xs text-muted-foreground">{t("legalDocuments.note")}</p>
        </CardContent>
      </Card>
    </>
  );
}
