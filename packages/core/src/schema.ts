import { z } from 'zod';

export const SLUG_REGEX = /^[a-z0-9]+(?:--?[a-z0-9]+)*$/;

export const PetJsonSchema = z.object({
  id: z.string().regex(SLUG_REGEX, 'id must be lowercase kebab-case (optional -- author separator)'),
  displayName: z.string().min(1).max(80),
  description: z.string().min(1).max(280),
  spriteVersionNumber: z.union([z.literal(1), z.literal(2)]).optional(),
  spritesheetPath: z
    .string()
    .min(1)
    .refine(
      (p) => !p.includes('/') && !p.includes('\\') && !p.includes('..'),
      'spritesheetPath must be a bare filename alongside pet.json',
    ),
});

export type PetJson = z.infer<typeof PetJsonSchema>;

export const ManifestVariantSchema = z.object({
  spriteVersionNumber: z.union([z.literal(1), z.literal(2)]),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  petJsonUrl: z.string().min(1),
  spritesheetUrl: z.string().min(1),
  zipUrl: z.string().min(1).optional(),
  sha256: z.object({
    petJson: z.string().regex(/^[a-f0-9]{64}$/),
    spritesheet: z.string().regex(/^[a-f0-9]{64}$/),
    zip: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  }),
  bytes: z.number().int().nonnegative(),
});

export type ManifestVariant = z.infer<typeof ManifestVariantSchema>;

export const ManifestPetEntrySchema = z.object({
  id: z.string().regex(SLUG_REGEX),
  /** Pokédex number; 0 for original pets that have none */
  dexId: z.number().int().nonnegative(),
  displayName: z.string().min(1),
  description: z.string().min(1),
  generation: z.number().int().min(1).max(9),
  types: z.array(z.string().min(1)).min(1),
  isShiny: z.boolean().default(false),
  source: z.enum(['original', 'board', 'gen5-showdown', 'pmd-collab', 'pokeapi-bw', 'custom']).default('gen5-showdown'),
  credits: z.array(z.string().min(1)).default([]),
  scaleFactor: z.number().int().positive().optional(),
  previewUrl: z.string().min(1),
  contactSheetUrl: z.string().min(1).optional(),
  /** True when the source art is a multi-frame loop rather than one still picture */
  animated: z.boolean().optional(),
  /** States that have their own artwork in catalog/sprites/<id>/<state>/ */
  posedStates: z.array(z.string().min(1)).optional(),
  variants: z
    .object({
      v1: ManifestVariantSchema.optional(),
      v2: ManifestVariantSchema.optional(),
    })
    .refine((v) => Boolean(v.v1 || v.v2), 'At least one variant (v1 or v2) is required'),
});

export type ManifestPetEntry = z.infer<typeof ManifestPetEntrySchema>;

export const CatalogManifestSchema = z.object({
  schemaVersion: z.literal(1),
  generatedAt: z.string().min(1),
  pets: z.array(ManifestPetEntrySchema),
});

export type CatalogManifest = z.infer<typeof CatalogManifestSchema>;

export const RosterEntrySchema = z.object({
  id: z.string().regex(SLUG_REGEX),
  /** Pokédex number; 0 for original pets that have none */
  dexId: z.number().int().nonnegative(),
  displayName: z.string().min(1),
  description: z.string().min(1),
  generation: z.number().int().min(1).max(9),
  types: z.array(z.string().min(1)).min(1),
  isShiny: z.boolean().optional().default(false),
  source: z.enum(['original', 'board', 'gen5-showdown', 'pmd-collab']).optional().default('gen5-showdown'),
  showdownId: z.string().min(1).optional(),
  spriteSubpath: z.string().optional(),
  /** True if native front sprite faces right instead of left */
  facesRight: z.boolean().optional().default(false),
  scaleOverride: z.number().int().min(1).max(6).optional(),
});

export type RosterEntry = z.infer<typeof RosterEntrySchema>;

export const RosterFileSchema = z.object({
  pets: z.array(RosterEntrySchema),
});

export type RosterFile = z.infer<typeof RosterFileSchema>;

export const FramePickSchema = z.object({
  action: z.string().min(1),
  dirRow: z.number().int().min(0).max(7).default(0),
  frame: z.number().int().min(0),
  dxPx: z.number().int().optional().default(0),
  dyPx: z.number().int().optional().default(0),
});

export type FramePick = z.infer<typeof FramePickSchema>;

export const StateOverrideSchema = z.union([
  z.object({
    action: z.string().min(1),
    dirRow: z.number().int().min(0).max(7).default(0),
    frames: z.array(z.number().int().min(0)).min(1),
    offsetsPx: z
      .array(z.tuple([z.number().int(), z.number().int()]))
      .optional(),
  }),
  z.object({
    picks: z.array(FramePickSchema).min(1),
  }),
]);

export type StateOverride = z.infer<typeof StateOverrideSchema>;

export const SpeciesOverrideSchema = z.object({
  id: z.string().regex(SLUG_REGEX),
  description: z.string().min(1).optional(),
  scaleOverride: z.number().int().min(1).max(6).optional(),
  targetGroundY: z.number().int().min(120).max(204).optional(),
  states: z
    .record(
      z.enum([
        'idle',
        'running-right',
        'running-left',
        'waving',
        'jumping',
        'failed',
        'waiting',
        'running',
        'review',
      ]),
      StateOverrideSchema,
    )
    .optional(),
  lookSourceAction: z.string().min(1).optional(),
});

export type SpeciesOverride = z.infer<typeof SpeciesOverrideSchema>;
