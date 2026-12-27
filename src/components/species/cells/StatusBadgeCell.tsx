import { Badge } from "@/components/ui/badge";
import { ExternalLink } from "lucide-react";
import {
  getIUCNBadgeColor,
  getVietnameseLegalBadgeColor,
} from "../utils/badge-utils";
import type { TranslationFunction } from "@/types/species";

interface StatusBadgeCellProps {
  status: string;
  note: string;
  isRedList: boolean;
  t: TranslationFunction;
}

export function StatusBadgeCell({
  status,
  note,
  isRedList,
  t,
}: StatusBadgeCellProps) {
  if (!status) {
    return null;
  }

  const getIucnLabel = (code: string) => {
    try {
      return t(`iucnCategories.${code}`);
    } catch {
      return code;
    }
  };

  const iucnLabel = isRedList ? getIucnLabel(status) : status;

  const badgeContent = (
    <Badge
      className={`text-xs px-2 py-1 ${
        isRedList
          ? `${getIUCNBadgeColor(status)} ${
              note ? "cursor-pointer hover:opacity-80 transition-opacity" : ""
            }`
          : getVietnameseLegalBadgeColor(status)
      }`}
      title={iucnLabel}
    >
      {status}
    </Badge>
  );

  return (
    <div className="text-center">
      <div>
        {isRedList && note ? (
          <a
            href={note}
            target="_blank"
            rel="noopener noreferrer"
            title={iucnLabel}
            className="group inline-flex flex-col items-center gap-1"
          >
            {badgeContent}
            <span className="flex items-center gap-1 text-xs text-blue-600 group-hover:underline dark:text-blue-400">
              {t("lookup.viewDetails")}
              <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
              <span className="sr-only">{t("lookup.opensInNewTab")}</span>
            </span>
          </a>
        ) : (
          badgeContent
        )}
        {!isRedList && note && (
          <div className="text-blue-400 text-xs mt-1">{note}</div>
        )}
      </div>
    </div>
  );
}
