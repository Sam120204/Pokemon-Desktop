import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PetDetailClient } from '@/components/PetDetailClient';
import { loadPetBySlug } from '@/lib/catalog';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const pet = await loadPetBySlug(slug);
  if (!pet) return { title: 'Pet not found · poképet' };
  return {
    title: `${pet.displayName}${pet.dexId ? ` (#${String(pet.dexId).padStart(4, '0')})` : ''} · poképet for Codex`,
    description: pet.description,
  };
}

export default async function PetDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const pet = await loadPetBySlug(slug);
  if (!pet) notFound();
  return <PetDetailClient pet={pet} />;
}
