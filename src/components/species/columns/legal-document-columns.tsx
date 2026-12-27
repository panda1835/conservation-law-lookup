import { createColumnHelper } from "@tanstack/react-table";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import type { ExtendedSpecies, TranslationFunction } from "@/types/species";
import { documentsById, type Language } from "@/data/legalDocuments";
import { getSpeciesLawEntries } from "@/utils/species";
import { StatusBadgeCell } from "../cells/StatusBadgeCell";

const columnHelper = createColumnHelper<ExtendedSpecies>();

interface ColumnMeta {
  docId?: string;
  isGroupHeader?: boolean;
  groupColSpan?: number;
  docUrl?: string;
  docShortName?: string;
}

function renderLawEntries(
  entries: ReturnType<typeof getSpeciesLawEntries>,
  isRedList: boolean,
  t: TranslationFunction
) {
  return entries.map(({ value, note }) => (
    <StatusBadgeCell
      key={JSON.stringify([value, note])}
      status={value}
      note={note}
      isRedList={isRedList}
      t={t}
    />
  ));
}

function createDocumentColumns(
  docId: string,
  locale: string,
  t: TranslationFunction
) {
  const doc = documentsById.get(docId);
  if (!doc) return [];

  const isRedList = doc.kind === "assessment";
  const language = locale as Language;

  return doc.categories.map((category, categoryIndex) =>
    columnHelper.accessor(
      (row) => getSpeciesLawEntries(row, docId, category.id)
        .map((law) => law.value)
        .filter((value, index, codes) => codes.indexOf(value) === index)
        .join(" / "),
      {
        id: `${docId}-${category.id}`,
        header: ({ column }) => (
          <div className="text-center">
            <div className="text-xs text-wrap mt-1 flex items-center justify-center gap-1">
              {category.name[language]}
              <button
                onClick={() =>
                  column.toggleSorting(column.getIsSorted() === "asc")
                }
                className="hover:text-primary"
              >
                {column.getIsSorted() ? (
                  column.getIsSorted() === "asc" ? (
                    <ArrowUp className="h-3 w-3" />
                  ) : (
                    <ArrowDown className="h-3 w-3" />
                  )
                ) : (
                  <ArrowUpDown className="h-3 w-3 opacity-50" />
                )}
              </button>
            </div>
          </div>
        ),
        meta: {
          docId,
          isGroupHeader: categoryIndex === 0 && doc.categories.length === 2,
          groupColSpan: doc.categories.length === 2 ? 2 : 1,
          docUrl: doc.url,
          docShortName: doc.shortName[locale as Language],
        } as ColumnMeta,
        cell: (info) =>
          renderLawEntries(
            getSpeciesLawEntries(info.row.original, docId, category.id, language),
            isRedList,
            t
          ),
        enableSorting: true,
        enableColumnFilter: true,
        filterFn: (row, columnId, value: string) => {
          const code = value.trim().toUpperCase();
          return !code || row.getValue<string>(columnId)
            .split(" / ")
            .some((status) => status.toUpperCase() === code);
        },
        size: 120,
        minSize: 80,
        maxSize: 200,
      }
    )
  );
}

export function createLegalDocumentColumns(
  selectedDocuments: string[],
  locale: string,
  t: TranslationFunction
) {
  return selectedDocuments.flatMap((docId) =>
    createDocumentColumns(docId, locale, t)
  );
}
