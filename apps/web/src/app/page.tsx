import { FALLBACK_PROVIDERS, getFallbackIncidents } from '@/lib/fallback-data';
import { RadarHomeShell } from '@/components/RadarHomeShell';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const initialIncidents = getFallbackIncidents();
  const initialProviders = FALLBACK_PROVIDERS;

  return (
    <RadarHomeShell
      initialIncidents={initialIncidents}
      initialProviders={initialProviders}
    />
  );
}
