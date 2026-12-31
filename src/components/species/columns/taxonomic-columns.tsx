import { createColumnHelper } from "@tanstack/react-table";
import type {
  ExtendedSpecies,
  TaxonomicDetails,
  TranslationFunction,
} from "@/types/species";
import { CompactSortableHeader } from "../headers/SortableHeader";

const columnHelper = createColumnHelper<ExtendedSpecies>();
const taxonomicFields = [
  { key: "kingdom", latinAccessor: "kingdom_latin", viAccessor: "kingdom_vi" },
  { key: "phylum", latinAccessor: "phylum_latin", viAccessor: "phylum_vi" },
  { key: "class", latinAccessor: "class_latin", viAccessor: "class_vi" },
  { key: "order", latinAccessor: "order_latin", viAccessor: "order_vi" },
  { key: "family", latinAccessor: "family_latin", viAccessor: "family_vi" },
] as const;

export function createTaxonomicColumns(
  showTaxonomicDetails: TaxonomicDetails,
  t: TranslationFunction
) {
  return taxonomicFields
    .filter(({ key }) => showTaxonomicDetails[key])
    .map(({ key, latinAccessor, viAccessor }) =>
      columnHelper.accessor(latinAccessor, {
        header: ({ column }) => (
          <CompactSortableHeader column={column}>
            {t(`controls.${key}`)}
          </CompactSortableHeader>
        ),
        cell: ({ row, getValue }) => (
          <div className="text-sm whitespace-normal break-words">
            <div>{getValue()}</div>
            <div className="text-muted-foreground">
              {row.original[viAccessor]}
            </div>
          </div>
        ),
        filterFn: (row, _columnId, value) => {
          const query = String(value).trim().toLocaleLowerCase();
          return [row.original[latinAccessor], row.original[viAccessor]].some(
            (name) => name.toLocaleLowerCase().includes(query)
          );
        },
        size: 160,
        minSize: 100,
        maxSize: 300,
      })
    );
}
