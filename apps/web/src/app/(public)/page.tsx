import { FALLBACK_STATIONS } from '@/lib/fallback-data';
import { VoiceHomeWorkspace } from '@/components/VoiceHomeWorkspace';

export const dynamic = 'force-dynamic';

export default function PublicHomePage() {
  return <VoiceHomeWorkspace initialStations={FALLBACK_STATIONS} />;
}
