import { NextResponse } from 'next/server';
import { loadCatalogManifest } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const manifest = await loadCatalogManifest();
    return NextResponse.json(manifest, {
      headers: {
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: 'Catalog manifest not found. Run `pnpm compile:flagship` to generate it.',
        detail: err instanceof Error ? err.message : String(err),
      },
      { status: 503 },
    );
  }
}
