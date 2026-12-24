'use client';

import { useState } from 'react';
import {
  inspectWebpHeader,
  resolveContractVersion,
  validateAtlasRgba,
  validatePetJson,
  type AtlasValidationResult,
  type ManifestPetEntry,
  type ValidationIssue,
} from '@pokemon-desktop/core';

interface ReportState {
  label: string;
  valid: boolean;
  petJsonIssues: ValidationIssue[];
  atlasResult?: AtlasValidationResult;
  webpHeaderSummary?: string;
}

async function decodeImageToRgba(blob: Blob): Promise<{ width: number; height: number; data: Uint8Array }> {
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.drawImage(bitmap, 0, 0);
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  bitmap.close();
  return {
    width: imgData.width,
    height: imgData.height,
    data: new Uint8Array(imgData.data.buffer, imgData.data.byteOffset, imgData.data.byteLength),
  };
}

export function ValidatorClient({ pets }: { pets: ManifestPetEntry[] }) {
  const [petJsonFile, setPetJsonFile] = useState<File | null>(null);
  const [sheetFile, setSheetFile] = useState<File | null>(null);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<ReportState | null>(null);

  async function runValidation(
    label: string,
    petJsonRaw: unknown,
    sheetBlob: Blob,
    expectedFolder?: string,
  ) {
    setRunning(true);
    try {
      const petCheck = validatePetJson(petJsonRaw, expectedFolder);
      const sheetBytes = new Uint8Array(await sheetBlob.arrayBuffer());
      const header = inspectWebpHeader(sheetBytes);
      const version = petCheck.data ? resolveContractVersion(petCheck.data) : 2;
      const decoded = await decodeImageToRgba(sheetBlob);
      const atlasResult = validateAtlasRgba(decoded, version);

      setReport({
        label,
        valid: petCheck.valid && atlasResult.valid,
        petJsonIssues: petCheck.issues,
        atlasResult,
        webpHeaderSummary: header.isWebp
          ? `${header.format ?? 'WEBP'} ${header.width ?? '?'}×${header.height ?? '?'}`
          : 'Non-WebP image (Codex recommends lossless WebP)',
      });
    } catch (err) {
      setReport({
        label,
        valid: false,
        petJsonIssues: [
          {
            code: 'VALIDATION_ERROR',
            severity: 'error',
            message: err instanceof Error ? err.message : String(err),
          },
        ],
      });
    } finally {
      setRunning(false);
    }
  }

  async function handleLocalFiles(e: React.FormEvent) {
    e.preventDefault();
    if (!petJsonFile || !sheetFile) return;
    const text = await petJsonFile.text();
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      setReport({
        label: petJsonFile.name,
        valid: false,
        petJsonIssues: [{ code: 'JSON_PARSE', severity: 'error', message: 'pet.json is not valid JSON' }],
      });
      return;
    }
    await runValidation(`${petJsonFile.name} + ${sheetFile.name}`, parsed, sheetFile);
  }

  async function inspectBuiltIn(pet: ManifestPetEntry, version: 1 | 2) {
    const variant = version === 2 ? pet.variants.v2 : pet.variants.v1;
    if (!variant) return;
    setRunning(true);
    try {
      const [jsonRes, imgRes] = await Promise.all([
        fetch(variant.petJsonUrl),
        fetch(variant.spritesheetUrl),
      ]);
      if (!jsonRes.ok || !imgRes.ok) {
        throw new Error(
          `Failed to load built-in assets (pet.json HTTP ${jsonRes.status}, spritesheet HTTP ${imgRes.status})`,
        );
      }
      const petJsonRaw = await jsonRes.json();
      const blob = await imgRes.blob();
      await runValidation(`${pet.displayName} (v${version})`, petJsonRaw, blob, pet.id);
    } catch (err) {
      setReport({
        label: `${pet.displayName} (v${version})`,
        valid: false,
        petJsonIssues: [
          {
            code: 'FETCH_ERROR',
            severity: 'error',
            message: err instanceof Error ? err.message : String(err),
          },
        ],
      });
      setRunning(false);
    }
  }

  return (
    <div className="container prose">
      <h1>Browser Package Validator</h1>
      <p>
        Verify any Codex Pet package (<code>pet.json</code> + <code>spritesheet.webp</code>) directly
        in your browser against the exact v1 (<code>1536×1872</code>) and v2 (<code>1536×2288</code>)
        atlas contracts, trailing-cell transparency, and strict zero-RGB alpha hygiene.
      </p>

      <div className="panel-card" style={{ marginBottom: 20 }}>
        <h2>Quick Self-Check on Built-In Flagship Pets</h2>
        <div className="btn-row">
          {pets.map((p) => (
            <button
              key={p.id}
              type="button"
              id={`validate-builtin-${p.id}`}
              className="secondary-btn"
              disabled={running}
              onClick={() => inspectBuiltIn(p, 2)}
            >
              Validate {p.displayName} (v2)
            </button>
          ))}
        </div>
      </div>

      <form className="panel-card" onSubmit={handleLocalFiles}>
        <h2>Validate Your Own Local Files</h2>
        <div style={{ display: 'grid', gap: 12, marginBottom: 14 }}>
          <label style={{ display: 'grid', gap: 6, fontSize: '0.9rem', fontWeight: 600 }}>
            <span>1. Select pet.json</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => setPetJsonFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <label style={{ display: 'grid', gap: 6, fontSize: '0.9rem', fontWeight: 600 }}>
            <span>2. Select spritesheet.webp (or PNG)</span>
            <input
              type="file"
              accept="image/webp,image/png"
              onChange={(e) => setSheetFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        <button
          type="submit"
          className="primary-btn"
          disabled={!petJsonFile || !sheetFile || running}
        >
          {running ? 'Checking pixels...' : 'Run Strict Validation'}
        </button>
      </form>

      {report ? (
        <div className="panel-card" style={{ marginTop: 22 }} id="validation-report">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
            <h2 style={{ margin: 0 }}>{report.label}</h2>
            <span className={report.valid ? 'status-pass' : 'status-fail'}>
              {report.valid ? 'PASS' : 'FAIL'}
            </span>
          </div>

          {report.atlasResult ? (
            <table className="spec-table">
              <tbody>
                <tr>
                  <th>Contract Version</th>
                  <td>v{report.atlasResult.stats.version}</td>
                </tr>
                <tr>
                  <th>Dimensions</th>
                  <td>
                    {report.atlasResult.stats.width} × {report.atlasResult.stats.height} px (
                    {report.webpHeaderSummary})
                  </td>
                </tr>
                <tr>
                  <th>Active Cells</th>
                  <td>
                    {report.atlasResult.stats.activeCellCount} checked (
                    {report.atlasResult.stats.emptyActiveCells} empty)
                  </td>
                </tr>
                <tr>
                  <th>Trailing Unused Cells</th>
                  <td>{report.atlasResult.stats.dirtyTrailingCells} dirty</td>
                </tr>
                <tr>
                  <th>Transparent RGB Residue</th>
                  <td>{report.atlasResult.stats.dirtyTransparentPixels} dirty pixels</td>
                </tr>
              </tbody>
            </table>
          ) : null}

          {[...report.petJsonIssues, ...(report.atlasResult?.issues ?? [])].length > 0 ? (
            <ul style={{ color: 'var(--err)', paddingLeft: 18 }}>
              {[...report.petJsonIssues, ...(report.atlasResult?.issues ?? [])].map((iss, i) => (
                <li key={i}>
                  <code>{iss.code}</code>: {iss.message}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ color: 'var(--ok)', margin: 0, fontWeight: 600 }}>
              All manifest, dimension, trailing-cell, and zero-RGB alpha hygiene checks passed.
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
