"use client";

import { useMemo, useRef, useState, type CSSProperties } from "react";
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  type SortingState,
  type ColumnFiltersState,
  type ColumnResizeMode,
} from "@tanstack/react-table";
import { Table, TableHeader } from "@/components/ui/table";
import { Scale } from "lucide-react";
import { TaxonomicDetailsToggle } from "./TaxonomicDetailsToggle";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  ExtendedSpecies,
  TaxonomicDetails,
  TranslationFunction,
} from "@/types/species";

// Import column factories
import {
  createImageColumn,
  createScientificNameColumn,
  createCommonNameColumn,
} from "./columns/basic-columns";
import { createTaxonomicColumns } from "./columns/taxonomic-columns";
import { createLegalDocumentColumns } from "./columns/legal-document-columns";

// Import table part components
import { GroupedHeaderRow } from "./table-parts/GroupedHeaderRow";
import { ColumnHeaderRow } from "./table-parts/ColumnHeaderRow";
import { FilterRow } from "./table-parts/FilterRow";
import { SpeciesTableBody } from "./table-parts/SpeciesTableBody";

interface SpeciesTableProps {
  filteredData: ExtendedSpecies[];
  selectedDocuments: string[];
  showTaxonomicDetails: TaxonomicDetails;
  setShowTaxonomicDetails: React.Dispatch<React.SetStateAction<TaxonomicDetails>>;
  searchTerm: string;
  locale: string;
  t: TranslationFunction;
  onExportCSV: () => void;
}

export const SpeciesTable = ({
  filteredData,
  selectedDocuments,
  showTaxonomicDetails,
  setShowTaxonomicDetails,
  searchTerm,
  locale,
  t,
  // onExportCSV is kept for future use with export button
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onExportCSV,
}: SpeciesTableProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLTableSectionElement>(null);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [columnResizeMode] = useState<ColumnResizeMode>("onChange");

  // Define columns dynamically based on selected documents and taxonomic details
  const columns = useMemo(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cols: any[] = [];

    // Basic columns
    cols.push(createImageColumn(t));
    cols.push(createScientificNameColumn(t));
    cols.push(createCommonNameColumn(t));

    // Taxonomic columns
    cols.push(...createTaxonomicColumns(showTaxonomicDetails, t));

    // Legal document columns
    cols.push(
      ...createLegalDocumentColumns(
        selectedDocuments,
        locale,
        t
      )
    );

    return cols;
  }, [
    selectedDocuments,
    showTaxonomicDetails,
    locale,
    t,
  ]);

  const table = useReactTable({
    data: filteredData,
    columns,
    state: {
      sorting,
      columnFilters,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    columnResizeMode,
    enableColumnResizing: true,
  });

  const visibleColumns = table.getVisibleLeafColumns();
  const tableWidth = table.getTotalSize();
  const extraColumnWidth = `max(0px, (100cqw - ${tableWidth}px) / ${visibleColumns.length})`;
  const imageWidth = table.getColumn("image")?.getSize() ?? 120;
  const tableStyle = {
    minWidth: tableWidth,
    tableLayout: "fixed",
    "--scientific-column-left": `calc(${imageWidth}px + ${extraColumnWidth})`,
  } as CSSProperties;

  if (selectedDocuments.length === 0) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center text-muted-foreground">
            <p>{t("empty.selectDocument")}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-[calc(100dvh-3rem)] min-h-0 gap-3 scroll-my-6">
      <CardHeader className="shrink-0">
        <div className="flex justify-between items-start">
          <div className="flex-1">
            <CardTitle className="flex items-center gap-2 text-lg leading-7">
              <Scale className="size-5 shrink-0" aria-hidden="true" />
              {t("table.title")}
            </CardTitle>
            <CardDescription className="mt-2">
              <p className="text">
                {t("results.showing")}{" "}
                <span className="font-bold">
                  {table.getRowModel().rows.length}
                </span>{" "}
                {t("results.species")}
                {searchTerm && (
                  <span>
                    {" "}
                    {t("results.matching")} &ldquo;
                    <span className="italic">{searchTerm}</span>&rdquo;
                  </span>
                )}
              </p>
            </CardDescription>
            <div className="mt-3">
              <TaxonomicDetailsToggle
                showTaxonomicDetails={showTaxonomicDetails}
                setShowTaxonomicDetails={setShowTaxonomicDetails}
                t={t}
              />
            </div>
          </div>
          {/* <Button
            onClick={onExportCSV}
            disabled={filteredData.length === 0}
            className="ml-4 shrink-0 hidden md:block w-fit"
            variant="default"
          >
            <div className="flex items-center">
              <Download className="w-4 h-4 mr-3" />
              {t("table.exportCSV")}
            </div>
          </Button> */}
        </div>
      </CardHeader>
      <CardContent className="flex min-h-0 flex-1 flex-col">
        <div ref={scrollRef} className="min-h-0 w-full flex-1 overflow-auto rounded-md border [container-type:inline-size]">
          <Table
            containerClassName="overflow-visible"
            className="border-separate border-spacing-0 [&_tbody_td]:border-b [&_tbody_tr:last-child_td]:border-b-0"
            style={tableStyle}
          >
            <colgroup>
              {visibleColumns.map((column) => (
                <col key={column.id} style={{ width: `calc(${column.getSize()}px + ${extraColumnWidth})` }} />
              ))}
            </colgroup>
            <TableHeader ref={headerRef} className="sticky top-0 z-30 bg-card [&_th]:border-b [&_th]:bg-card">
              <GroupedHeaderRow table={table} />
              <ColumnHeaderRow table={table} />
              <FilterRow table={table} locale={locale} />
            </TableHeader>
            <SpeciesTableBody
              table={table}
              columnsLength={columns.length}
              scrollRef={scrollRef}
              headerRef={headerRef}
              t={t}
            />
          </Table>
        </div>
      </CardContent>
    </Card>
  );
};
