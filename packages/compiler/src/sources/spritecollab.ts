import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const REPO = 'PMDCollab/SpriteCollab';
const RAW_BASE = `https://raw.githubusercontent.com/${REPO}/master`;

export function formatDexId(dexId: number): string {
  return String(dexId).padStart(4, '0');
}

export class SpriteCollabClient {
  private readonly cacheDir: string;

  constructor(cacheDir: string) {
    this.cacheDir = cacheDir;
  }

  private async fetchRawOrGh(repoPath: string): Promise<Buffer | null> {
    const cacheFile = path.join(this.cacheDir, repoPath);
    try {
      return await readFile(cacheFile);
    } catch {
      // cache miss
    }

    let data: Buffer | null = null;

    // 1. Try direct raw.githubusercontent.com first (fast, no API rate limit)
    try {
      const res = await fetch(`${RAW_BASE}/${repoPath}`, {
        signal: AbortSignal.timeout(15_000),
      });
      if (res.ok) {
        data = Buffer.from(await res.arrayBuffer());
      } else if (res.status === 404) {
        return null;
      }
    } catch {
      // Fall back to gh api below
    }

    // 2. Fallback to GitHub CLI (`gh api`) for environments where github.com is proxied via plugin
    if (data === null) {
      try {
        const { stdout } = await execFileAsync(
          'gh',
          ['api', `repos/${REPO}/contents/${repoPath}`, '--jq', '.content'],
          { maxBuffer: 25 * 1024 * 1024 },
        );
        const trimmed = stdout.trim();
        if (trimmed && trimmed !== 'null') {
          data = Buffer.from(trimmed.replace(/\s+/g, ''), 'base64');
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('404') || msg.includes('Not Found')) {
          return null;
        }
        throw new Error(`Failed to fetch ${repoPath} from ${REPO}: ${msg}`);
      }
    }

    if (data !== null) {
      await mkdir(path.dirname(cacheFile), { recursive: true });
      await writeFile(cacheFile, data);
    }

    return data;
  }

  async fetchCreditNames(): Promise<string> {
    const buf = await this.fetchRawOrGh('credit_names.txt');
    return buf ? buf.toString('utf8') : '';
  }

  speciesBasePath(dexId: number, spriteSubpath?: string): string {
    const dex = formatDexId(dexId);
    return spriteSubpath ? `sprite/${dex}/${spriteSubpath}` : `sprite/${dex}`;
  }

  async fetchAnimDataXml(dexId: number, spriteSubpath?: string): Promise<string> {
    const base = this.speciesBasePath(dexId, spriteSubpath);
    const buf = await this.fetchRawOrGh(`${base}/AnimData.xml`);
    if (!buf) {
      throw new Error(`AnimData.xml not found for ${base}`);
    }
    return buf.toString('utf8');
  }

  async fetchCreditsTxt(dexId: number, spriteSubpath?: string): Promise<string> {
    const base = this.speciesBasePath(dexId, spriteSubpath);
    const buf = await this.fetchRawOrGh(`${base}/credits.txt`);
    return buf ? buf.toString('utf8') : '';
  }

  async fetchActionSheets(
    dexId: number,
    actionName: string,
    spriteSubpath?: string,
  ): Promise<{
    anim: Buffer;
    shadow: Buffer | null;
    offsets: Buffer | null;
  }> {
    const base = this.speciesBasePath(dexId, spriteSubpath);
    const [anim, shadow, offsets] = await Promise.all([
      this.fetchRawOrGh(`${base}/${actionName}-Anim.png`),
      this.fetchRawOrGh(`${base}/${actionName}-Shadow.png`),
      this.fetchRawOrGh(`${base}/${actionName}-Offsets.png`),
    ]);

    if (!anim) {
      throw new Error(`Missing sprite sheet: ${base}/${actionName}-Anim.png`);
    }

    return { anim, shadow, offsets };
  }
}
