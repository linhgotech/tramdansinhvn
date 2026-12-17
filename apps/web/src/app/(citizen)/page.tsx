import { CATEGORY_BY_SLUG, PROVINCE_BY_SLUG, type DispatchCategoryId } from '@tram-dan-sinh/shared';
import { VoiceRadarClient } from '@/components/VoiceRadarClient';

export const dynamic = 'force-dynamic';

interface CitizenHomeProps {
  searchParams: Promise<{ category?: string; province?: string }>;
}

export default async function CitizenHomePage({ searchParams }: CitizenHomeProps) {
  const sp = await searchParams;
  const catFromSlug = sp.category ? CATEGORY_BY_SLUG[sp.category]?.id : undefined;
  const provFromSlug = sp.province ? PROVINCE_BY_SLUG[sp.province]?.code : undefined;

  return (
    <VoiceRadarClient
      initialCategory={catFromSlug as DispatchCategoryId | undefined}
      initialProvinceCode={provFromSlug ?? 'CT'}
    />
  );
}
