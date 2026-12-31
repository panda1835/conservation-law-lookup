import Link from 'next/link';
import { Footer } from '@/components/home/Footer';
import { SupportedSpeciesTable } from '@/components/recognition/SupportedSpeciesTable';
import names from '@/lib/ai_species.json';
import taxa from '@/lib/species_master.json';
import { normalizeScientificName } from '@/lib/utils';
import { getSpeciesDetails } from '@/app/api/v1/catalog';

export default async function AISpeciesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const vi = locale === 'vi';
  const species = names.map((scientificName) => {
    const exact = taxa.filter((taxon) => normalizeScientificName(taxon.scientific_name.value) === scientificName);
    const matching = exact.length ? exact : taxa.filter((taxon) =>
      normalizeScientificName(taxon.scientific_name.value).split(/\s+/).slice(0, 2).join(' ') === scientificName,
    );
    const details = matching.flatMap((taxon) => {
      const detail = getSpeciesDetails(taxon.id);
      return detail ? [detail] : [];
    });
    return {
      scientificName,
      commonNames: {
        vi: [...new Set(details.flatMap((detail) => [detail.commonNames.vi, ...detail.aliases.vi]).filter(Boolean))].join(' · '),
        en: [...new Set(details.flatMap((detail) => [detail.commonNames.en, ...detail.aliases.en]).filter(Boolean))].join(' · '),
      },
      taxonomy: {
        kingdom: { latin: matching[0]?.kingdom_latin ?? '', vi: matching[0]?.kingdom_vi ?? '' },
        phylum: { latin: matching[0]?.phylum_latin ?? '', vi: matching[0]?.phylum_vi ?? '' },
        class: { latin: matching[0]?.class_latin ?? '', vi: matching[0]?.class_vi ?? '' },
        order: { latin: matching[0]?.order_latin ?? '', vi: matching[0]?.order_vi ?? '' },
        family: { latin: matching[0]?.family_latin ?? '', vi: matching[0]?.family_vi ?? '' },
        genus: { latin: scientificName.split(' ')[0], vi: '' },
      },
      image: details.flatMap((detail) => detail.images).find((image) => image.url.trim()) ?? null,
    };
  });

  return <>
    <Link href={`/${locale}`} className="mb-6 inline-block text-sm underline underline-offset-4">{vi ? '← Về trang tra cứu' : '← Back to lookup'}</Link>
    <section className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">{vi ? 'Danh sách các loài được AI nhận diện' : 'Species supported by AI recognition'}</h1>
      </div>
      <SupportedSpeciesTable species={species} />
    </section>
    <Footer />
  </>;
}
