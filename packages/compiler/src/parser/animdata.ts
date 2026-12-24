import { XMLParser } from 'fast-xml-parser';

export interface ParsedAnimEntry {
  name: string;
  frameWidth: number;
  frameHeight: number;
  durations: number[];
  frameCount: number;
  /** Canonical source action name (differs from `name` when resolved via CopyOf) */
  sourceName: string;
}

export interface ParsedAnimData {
  shadowSize: number;
  anims: Map<string, ParsedAnimEntry>;
}

interface RawAnimNode {
  Name?: string;
  FrameWidth?: number | string;
  FrameHeight?: number | string;
  CopyOf?: string;
  Durations?: {
    Duration?: number | string | Array<number | string>;
  };
}

export function parseAnimDataXml(xml: string): ParsedAnimData {
  const parser = new XMLParser({
    ignoreAttributes: true,
    parseTagValue: true,
    trimValues: true,
  });

  const parsed = parser.parse(xml) as {
    AnimData?: {
      ShadowSize?: number | string;
      Anims?: {
        Anim?: RawAnimNode | RawAnimNode[];
      };
    };
  };

  const root = parsed.AnimData;
  if (!root?.Anims?.Anim) {
    throw new Error('Invalid AnimData.xml: missing AnimData.Anims.Anim');
  }

  const rawList = Array.isArray(root.Anims.Anim) ? root.Anims.Anim : [root.Anims.Anim];
  const concrete = new Map<string, ParsedAnimEntry>();
  const aliases: Array<{ name: string; copyOf: string }> = [];

  for (const node of rawList) {
    const name = typeof node.Name === 'string' ? node.Name.trim() : '';
    if (!name) continue;

    if (typeof node.CopyOf === 'string' && node.CopyOf.trim()) {
      aliases.push({ name, copyOf: node.CopyOf.trim() });
      continue;
    }

    const frameWidth = Number(node.FrameWidth);
    const frameHeight = Number(node.FrameHeight);
    if (!Number.isFinite(frameWidth) || !Number.isFinite(frameHeight) || frameWidth <= 0 || frameHeight <= 0) {
      continue;
    }

    const rawDur = node.Durations?.Duration;
    const durations = (Array.isArray(rawDur) ? rawDur : rawDur !== undefined ? [rawDur] : [])
      .map((d) => Number(d))
      .filter((d) => Number.isFinite(d) && d > 0);

    const frameCount = Math.max(1, durations.length);
    concrete.set(name, {
      name,
      frameWidth,
      frameHeight,
      durations: durations.length > 0 ? durations : [10],
      frameCount,
      sourceName: name,
    });
  }

  const anims = new Map<string, ParsedAnimEntry>(concrete);
  for (const alias of aliases) {
    const target = concrete.get(alias.copyOf);
    if (target) {
      anims.set(alias.name, {
        ...target,
        name: alias.name,
        sourceName: target.sourceName,
      });
    }
  }

  return {
    shadowSize: Number(root.ShadowSize) || 2,
    anims,
  };
}

export function parseCreditNames(content: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('Name\t') || trimmed.startsWith('#')) continue;
    const cols = trimmed.split('\t');
    // credit_names.txt format: Name \t DiscordID \t Contact
    if (cols.length >= 2) {
      const displayName = cols[0].trim();
      const authorId = cols[1].trim();
      if (authorId && displayName) {
        map.set(authorId, displayName);
      }
    }
  }
  return map;
}

export function parseSpeciesCredits(
  creditsTxt: string,
  creditNames: Map<string, string>,
): string[] {
  const seen = new Set<string>();
  const credits: string[] = [];

  for (const line of creditsTxt.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const cols = trimmed.split('\t');
    if (cols.length < 3) continue;
    const authorId = cols[1].trim();
    const status = cols[2].trim();
    if (status === 'OLD') continue;

    const resolved = creditNames.get(authorId) ?? authorId;
    if (resolved && !seen.has(resolved)) {
      seen.add(resolved);
      credits.push(resolved);
    }
  }

  return credits.length > 0 ? credits : ['PMDCollab Contributors'];
}
