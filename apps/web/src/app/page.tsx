import { HomeClient } from '@/components/HomeClient';
import { loadCatalogManifest } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const manifest = await loadCatalogManifest();
  return <HomeClient pets={manifest.pets} />;
}
