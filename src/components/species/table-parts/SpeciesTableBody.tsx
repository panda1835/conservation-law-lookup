import { useCallback, useLayoutEffect, useState, type RefObject } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { TableBody, TableCell, TableRow } from "@/components/ui/table";
import { flexRender, type Table } from "@tanstack/react-table";
import type { ExtendedSpecies, TranslationFunction } from "@/types/species";

interface SpeciesTableBodyProps {
  table: Table<ExtendedSpecies>;
  columnsLength: number;
  scrollRef: RefObject<HTMLDivElement | null>;
  headerRef: RefObject<HTMLTableSectionElement | null>;
  t: TranslationFunction;
}

export function SpeciesTableBody({
  table,
  columnsLength,
  scrollRef,
  headerRef,
  t,
}: SpeciesTableBodyProps) {
  const rows = table.getRowModel().rows;
  const [headerHeight, setHeaderHeight] = useState(0);

  useLayoutEffect(() => {
    const header = headerRef.current;
    if (!header) return;

    const measureHeader = () => setHeaderHeight(header.getBoundingClientRect().height);
    measureHeader();
    const observer = new ResizeObserver(measureHeader);
    observer.observe(header);
    return () => observer.disconnect();
  }, [headerRef]);

  const getItemKey = useCallback((index: number) => rows[index].id, [rows]);
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 97,
    getItemKey,
    overscan: 6,
    scrollMargin: headerHeight,
  });

  if (rows.length === 0) {
    return (
      <TableBody>
        <TableRow>
          <TableCell
            colSpan={columnsLength}
            className="text-center text-muted-foreground py-10"
          >
            {t("empty.noResults")}
          </TableCell>
        </TableRow>
      </TableBody>
    );
  }

  const virtualRows = virtualizer.getVirtualItems();
  const first = virtualRows[0];
  const last = virtualRows.at(-1);
  const topSpace = first ? first.start - headerHeight : 0;
  const bottomSpace = virtualizer.getTotalSize() - (last ? last.end - headerHeight : 0);

  return (
    <TableBody>
      {topSpace > 0 && <SpacerRow height={topSpace} columnsLength={columnsLength} />}
      {virtualRows.map((virtualRow) => {
        const row = rows[virtualRow.index];
        return (
          <TableRow key={row.id} data-index={virtualRow.index} ref={virtualizer.measureElement}>
            {row.getVisibleCells().map((cell, index) => {
              const isImageColumn = index === 0;
              const isScientificNameColumn = index === 1;
              const isCommonNameColumn = index === 2;

              return (
                <TableCell
                  key={cell.id}
                  className={`
                    ${
                      isImageColumn
                        ? "sticky left-0 bg-background z-20 border-r p-2"
                        : ""
                    }
                    ${
                      isScientificNameColumn
                        ? "sticky bg-background z-20 border-r p-2"
                        : ""
                    }
                    ${
                      isCommonNameColumn
                        ? "bg-background z-20 border-r p-2"
                        : "p-2"
                    }
                    ${cell.column.id.includes("-") ? "border-l text-center" : ""}
                  `}
                  style={isScientificNameColumn ? { left: "var(--scientific-column-left)" } : undefined}
                >
                  {flexRender(cell.column.columnDef.cell, cell.getContext())}
                </TableCell>
              );
            })}
          </TableRow>
        );
      })}
      {bottomSpace > 0 && <SpacerRow height={bottomSpace} columnsLength={columnsLength} />}
    </TableBody>
  );
}

function SpacerRow({ height, columnsLength }: { height: number; columnsLength: number }) {
  return (
    <TableRow aria-hidden="true" className="border-0 hover:bg-transparent">
      <TableCell colSpan={columnsLength} className="p-0 !border-0" style={{ height }} />
    </TableRow>
  );
}
