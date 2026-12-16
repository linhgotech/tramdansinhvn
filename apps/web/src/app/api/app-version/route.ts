import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Live build-version probe for installed Mobile/Tablet PWAs.
 * Always served with no-store so installed apps detect new Vercel builds immediately.
 */
export async function GET() {
  const version =
    process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8) ||
    process.env.NEXT_PUBLIC_APP_VERSION ||
    'v2.1';

  return NextResponse.json(
    {
      version,
      checkedAt: new Date().toISOString(),
    },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        Pragma: 'no-cache',
      },
    },
  );
}
