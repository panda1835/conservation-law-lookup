'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { Camera } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { getIUCNBadgeColor, getVietnameseLegalBadgeColor } from '@/components/species/utils/badge-utils';
import type { RecognitionResult } from '@/types/recognition';
import type { Language } from '@/data/legalDocuments';
import { formatHarvestRestrictions } from '@/utils/species';

export function PhotoRecognition() {
  const t = useTranslations('recognition');
  const locale = useLocale() as Language;
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [matches, setMatches] = useState<RecognitionResult[]>([]);
  const [selected, setSelected] = useState<RecognitionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [finished, setFinished] = useState(false);
  const request = useRef<AbortController | null>(null);
  const detail = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => { if (selected) detail.current?.focus({ preventScroll: true }); }, [selected]);

  function choose(next: File | undefined) {
    if (!next) return;
    request.current?.abort();
    setLoading(false);
    setMatches([]);
    setSelected(null);
    setFinished(false);
    setError('');
    setPreview('');
    setFile(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(next.type)) {
      setError(t('unsupported_image'));
      return;
    }
    if (next.size > 4 * 1024 * 1024) {
      setError(t('image_too_large'));
      return;
    }
    setFile(next);
    void recognize(next);
  }

  async function recognize(image: File) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    setMatches([]);
    setSelected(null);
    setFinished(false);
    try {
      const response = await fetch('/api/recognize', {
        method: 'POST', headers: { 'Content-Type': image.type }, body: image, signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) {
        const known = ['unsupported_image', 'image_too_large', 'invalid_image', 'busy', 'quota_exceeded', 'queue_timeout'];
        throw new Error(known.includes(data.error) ? data.error : 'unavailable');
      }
      setMatches(data.matches);
      setFinished(true);
    } catch (failure) {
      if (!controller.signal.aborted) {
        const code = failure instanceof Error ? failure.message : '';
        setError(t(['unsupported_image', 'image_too_large', 'invalid_image', 'busy', 'quota_exceeded', 'queue_timeout', 'unavailable'].includes(code) ? code : 'unavailable'));
      }
    } finally {
      if (request.current === controller) setLoading(false);
    }
  }

  return (
    <section className="my-6 rounded-xl border bg-card p-4 pb-5 sm:p-6 sm:pb-5" aria-labelledby="photo-search-title">
      <h2 id="photo-search-title" className="flex items-center gap-2 text-lg font-semibold"><Camera className="size-5" aria-hidden="true" />{t('title')}</h2>
      <p className="mt-1 w-full text-sm text-muted-foreground">{t('description')}{' '}<Link href={`/${locale}/ai-species`} className="underline underline-offset-4">{locale === 'vi' ? 'Xem danh sách các loài được AI nhận diện tại đây' : 'View the list of species supported by AI here'}</Link>.</p>
      <label htmlFor="species-photo" className="relative mx-auto mt-5 flex aspect-square w-52 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-xl border-2 border-dashed bg-muted text-center focus-within:outline-2 focus-within:outline-ring">
        {preview ? <Image unoptimized src={preview} alt={t('yourPhoto')} fill className="object-contain" /> : <span className="p-4 text-sm"><Camera className="mx-auto mb-3 size-7" aria-hidden="true" />{t('choose')}</span>}
        <input id="species-photo" aria-label={t('choose')} type="file" accept="image/jpeg,image/png,image/webp" className="absolute inset-0 size-full cursor-pointer opacity-0" onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ''; }} />
      </label>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      <div role="status" className={`text-center text-sm text-muted-foreground${loading || (finished && !matches.length) ? " mt-3" : ""}`}>{loading ? t('loadingHint') : finished && !matches.length && t('empty')}</div>
      {!!matches.length && (
        <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {matches.map((match) => (
            <li key={match.scientificName}>
              <button type="button" aria-pressed={selected?.scientificName === match.scientificName} onClick={() => setSelected(match)} className="flex h-full w-full cursor-pointer items-center gap-3 rounded-lg border p-3 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring aria-pressed:border-primary aria-pressed:bg-accent">
                {match.images[0] && <Image unoptimized width={640} height={480} src={match.images[0].url} alt="" loading="lazy" className="size-14 shrink-0 rounded object-cover" />}
                <span className="min-w-0"><span className="block break-words font-medium">{match.commonNames[locale] || match.scientificName}</span>{match.commonNames[locale] && <span className="block text-sm italic text-muted-foreground">{match.scientificName}</span>}<span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">{['iucn', 'vnredlist'].map((id) => <span key={id} className="inline-flex items-center gap-1 text-xs">{id === 'iucn' ? 'IUCN' : 'SĐVN'}: {match.laws.find((law) => law.id === id)?.entries.flatMap((entry) => entry.statuses).filter((status) => status.code).map((status, index) => <Badge key={index} className={getIUCNBadgeColor(status.code!)}>{status.code}</Badge>) ?? '—'}</span>)}</span></span>
              </button>
            </li>
          ))}
        </ol>
      )}
      {selected && (
        <div className="mt-6 border-t pt-5">
          <h3 ref={detail} tabIndex={-1} className="text-xl font-semibold outline-none">{selected.commonNames[locale] || selected.scientificName}{selected.commonNames[locale] && <span className="mt-1 block text-base font-normal italic text-muted-foreground">{selected.scientificName}</span>}</h3>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <figure><Image unoptimized width={640} height={480} src={preview} alt={t('yourPhoto')} className="h-64 w-full rounded-lg bg-muted object-contain" /><figcaption className="mt-2 break-words text-xs text-muted-foreground">{t('yourPhoto')}</figcaption></figure>
            <div className="min-w-0 space-y-4">
              {selected.images.length ? selected.images.map((image) => <figure key={image.url}><Image unoptimized width={640} height={480} src={image.url} alt={selected.scientificName} loading="lazy" className="h-64 w-full rounded-lg bg-muted object-contain" /><figcaption className="mt-2 break-words text-xs text-muted-foreground">
                  {t('referencePhoto')}: {image.source?.trim() ? (
                    <a href={image.source} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-foreground">
                      {image.attribution}
                    </a>
                  ) : image.attribution}
                </figcaption></figure>) : <p className="flex h-64 items-center justify-center rounded-lg bg-muted p-4 text-sm text-muted-foreground">{t('noPhoto')}</p>}
            </div>
          </div>
          {selected.laws.length ? <ul className="mt-5 list-disc space-y-4 pl-5">
            {selected.laws.map((law) => <li key={law.id} className="text-sm">
              {['iucn', 'vnredlist'].includes(law.id) ? <>
                <span className="font-semibold">{law.id === 'iucn' ? 'IUCN' : 'SĐVN'}</span>: {law.entries.flatMap((entry) => entry.statuses).filter((status) => status.code).map((status, index) => <a key={index} href={status.url || law.url} target="_blank" rel="noreferrer" className="mr-1 inline-block"><Badge className={getIUCNBadgeColor(status.code!)}>{status.code}</Badge><span className="ml-1">(<span className="underline underline-offset-4">{locale === 'vi' ? 'Xem chi tiết' : 'View details'}</span>)</span></a>)}
              </> : law.id === 'cites' ? <>
                <a href={law.url} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">{law.name[locale]}</a>:
                <ul className="mt-1 list-disc space-y-1 pl-5">
                  {law.entries.flatMap((entry, index) => entry.statuses.flatMap((status, i) => [
                    <li key={`${index}-${i}-appendix`}>{entry.categories.find((category) => category.id === status.categoryId)?.name[locale]}{' '}{status.code && <Badge className={getVietnameseLegalBadgeColor(status.code)}>{status.code}</Badge>}</li>,
                    ...(status.listedTaxon ? [<li key={`${index}-${i}-taxon`}>{t('listedAs')}: {status.listedTaxon}</li>] : []),
                    ...(status.condition ? [<li key={`${index}-${i}-condition`}>{status.condition}</li>] : []),
                    ...(entry.note ? [<li key={`${index}-${i}-note`}>{entry.note}</li>] : []),
                  ]))}
                </ul>
              </> : <>
                <a href={law.url} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">{law.name[locale]}</a>:
                <ul className={law.entries.reduce((count, entry) => count + entry.statuses.length, 0) > 1 ? 'mt-1 list-disc space-y-1 pl-5' : 'mt-1 space-y-1'}>
                  {law.entries.flatMap((entry, index) => entry.statuses.map((status, i) => <li key={`${index}-${i}`}>
                    {entry.categories.find((category) => category.id === status.categoryId)?.name[locale]}{' '}
                    {status.code && <Badge className={getVietnameseLegalBadgeColor(status.code)}>{status.code}</Badge>}
                    {entry.listedName !== selected.scientificName && <p>{t('listedAs')}: <i>{entry.listedName}</i></p>}
                    {status.listedTaxon && <p>{t('listedAs')}: {status.listedTaxon}</p>}
                    {status.condition && <p className="text-muted-foreground">{status.condition}</p>}
                    {status.harvest && <p>{formatHarvestRestrictions(status.harvest, locale)}</p>}
                    {entry.note && <p className="text-muted-foreground">{entry.note}</p>}
                  </li>))}
                </ul>
              </>}
            </li>)}
          </ul> : <p className="text-sm text-muted-foreground">{t('noLaws')}</p>}
        </div>
      )}
    </section>
  );
}
