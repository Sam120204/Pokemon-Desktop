import type { Metadata } from 'next';
import { ValidatorClient } from '@/components/ValidatorClient';
import { loadCatalogManifest } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Package Validator · poképet',
  description: 'Validate Codex Pet v1 & v2 packages directly in the browser.',
};

export default async function ValidatePage() {
  const manifest = await loadCatalogManifest();
  return <ValidatorClient pets={manifest.pets} />;
}
