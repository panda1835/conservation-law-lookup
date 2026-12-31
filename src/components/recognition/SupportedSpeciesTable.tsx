'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import { useLocale } from 'next-intl';
import { normalizeSearch } from '@/lib/utils';

const ranks = [
  { key: 'kingdom', vi: 'Giới', en: 'Kingdom' },
  { key: 'phylum', vi: 'Ngành', en: 'Phylum' },
  { key: 'class', vi: 'Lớp', en: 'Class' },
  { key: 'order', vi: 'Bộ', en: 'Order' },
  { key: 'family', vi: 'Họ', en: 'Family' },
  { key: 'genus', vi: 'Chi', en: 'Genus' },
] as const;

interface SupportedSpecies {
  scientificName: string;
  commonNames: { vi: string; en: string };
  taxonomy: Record<typeof ranks[number]['key'], { latin: string; vi: string }>;
  image: { url: string; attribution: string } | null;
}

export function SupportedSpeciesTable({ species }: { species: SupportedSpecies[] }) {
  const vi = useLocale() === 'vi';
  const [query, setQuery] = useState('');
  const index = useMemo(() => species.map((entry) => ({
    entry,
    search: normalizeSearch([entry.scientificName, entry.commonNames.vi, entry.commonNames.en, ...Object.values(entry.taxonomy).flatMap((rank) => [rank.latin, rank.vi])].join(' ')),
  })), [species]);
  const terms = normalizeSearch(query).split(' ').filter(Boolean);
  const filtered = index.filter(({ search }) => terms.every((term) => search.includes(term)));

  return <div className="space-y-3">
    <label htmlFor="ai-species-search" className="block text-sm font-medium">{vi ? 'Tìm kiếm' : 'Search'}</label>
    <input id="ai-species-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={vi ? 'Tên khoa học, tên thường gọi hoặc bất kỳ bậc phân loại nào…' : 'Scientific name, common name, or any taxonomic rank…'} className="w-full rounded-md border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-ring" />
    <p role="status" className="text-sm text-muted-foreground">{vi ? `${filtered.length} loài` : `${filtered.length} species`}</p>
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{vi ? 'Các loài được AI nhận diện' : 'AI supported species'}</caption>
        <thead className="bg-muted"><tr>
          {[vi ? 'Ảnh' : 'Thumbnail', vi ? 'Tên khoa học (Loài)' : 'Scientific name (Species)', vi ? 'Tên thường gọi' : 'Common name', ...ranks.map((rank) => vi ? rank.vi : rank.en)].map((label) => <th key={label} scope="col" className="px-4 py-3 font-medium">{label}</th>)}
        </tr></thead>
        <tbody>
          {filtered.map(({ entry }) => <tr key={entry.scientificName} className="border-t hover:bg-muted/50">
            <td className="w-24 px-4 py-3"><Image unoptimized src={entry.image?.url || '/placeholder-wildlife.svg'} alt={entry.scientificName} title={entry.image?.attribution} width={64} height={64} loading="lazy" className="size-16 rounded bg-muted object-cover" onError={(event) => { event.currentTarget.src = '/placeholder-wildlife.svg'; }} /></td>
            <td className="min-w-44 px-4 py-3 italic">{entry.scientificName}</td>
            <td className="min-w-48 px-4 py-3">{(vi ? entry.commonNames.vi : entry.commonNames.en) || (vi ? entry.commonNames.en : entry.commonNames.vi) || '—'}</td>
            {ranks.map(({ key }) => <td key={key} className="min-w-36 px-4 py-3">{entry.taxonomy[key].latin || '—'}{vi && entry.taxonomy[key].vi && <span className="block text-muted-foreground">{entry.taxonomy[key].vi}</span>}</td>)}
          </tr>)}
          {!filtered.length && <tr><td colSpan={3 + ranks.length} className="px-4 py-10 text-center text-muted-foreground">{vi ? 'Không tìm thấy loài phù hợp.' : 'No matching species found.'}</td></tr>}
        </tbody>
      </table>
    </div>
  </div>;
}
