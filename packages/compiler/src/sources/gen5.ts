import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const SHOWDOWN_BASE = 'https://play.pokemonshowdown.com/sprites';

export interface Gen5SpriteAsset {
  frontBuffer: Buffer;
  frontIsAnimated: boolean;
  backBuffer: Buffer | null;
  backIsAnimated: boolean;
  credits: string[];
}

export class Gen5SpriteClient {
  private readonly cacheDir: string;

  constructor(cacheDir: string) {
    this.cacheDir = cacheDir;
  }

  private async fetchCached(relPath: string): Promise<Buffer | null> {
    const cacheFile = path.join(this.cacheDir, relPath);
    try {
      return await readFile(cacheFile);
    } catch {
      // cache miss
    }

    const url = `${SHOWDOWN_BASE}/${relPath}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`Failed to fetch ${url}: HTTP ${res.status}`);
    }

    const buf = Buffer.from(await res.arrayBuffer());
    // Reject accidental HTML error responses
    if (buf.byteLength < 64 || buf.subarray(0, 15).toString('utf8').toLowerCase().includes('<!doctype')) {
      return null;
    }

    await mkdir(path.dirname(cacheFile), { recursive: true });
    await writeFile(cacheFile, buf);
    return buf;
  }

  async fetchSpecies(showdownId: string, generation: number): Promise<Gen5SpriteAsset> {
    const isPostGen5OrMega = generation > 5 || showdownId.includes('-mega');

    const [frontAni, frontStatic, backAni, backStatic] = await Promise.all([
      this.fetchCached(`gen5ani/${showdownId}.gif`),
      this.fetchCached(`gen5/${showdownId}.png`),
      this.fetchCached(`gen5ani-back/${showdownId}.gif`),
      this.fetchCached(`gen5-back/${showdownId}.png`),
    ]);

    const frontBuffer = frontAni ?? frontStatic;
    if (!frontBuffer) {
      throw new Error(`No Gen 5 pixel sprite found on Pokémon Showdown for "${showdownId}"`);
    }

    const backBuffer = backAni ?? backStatic;
    const credits = isPostGen5OrMega
      ? ['Game Freak / Nintendo', 'Smogon Sprite Project', 'Pokémon Showdown']
      : ['Game Freak / Nintendo (Gen 5 B&W)', 'Pokémon Showdown'];

    return {
      frontBuffer,
      frontIsAnimated: Boolean(frontAni),
      backBuffer,
      backIsAnimated: Boolean(backAni),
      credits,
    };
  }
}
