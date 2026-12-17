#!/usr/bin/env -S bun
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

export const DEFAULT_MAX_IMAGE_BYTES = 512 * 1024; // 512 KiB
export const DEFAULT_MAX_VIDEO_BYTES = 5 * 1024 * 1024; // 5 MiB

const DISALLOWED_IMAGE_EXTS = new Set(['.png', '.bmp', '.tif', '.tiff', '.gif']);
const ALLOWED_IMAGE_EXTS = new Set(['.webp', '.svg', '.avif']);
const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.webm']);

export interface MediaExceptionEntry {
  path?: string;
  prefix?: string;
  reason: string;
}

export interface MediaPolicyConfig {
  maxImageBytes: number;
  maxVideoBytes: number;
  exceptions: MediaExceptionEntry[];
}

export interface MediaFinding {
  path: string;
  code: 'DISALLOWED_FORMAT' | 'OVERSIZED_IMAGE' | 'OVERSIZED_VIDEO';
  detail: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeRelPath(p: string): string {
  return p.replaceAll('\\', '/').replace(/^\.\//, '');
}

export function loadMediaPolicy(rootDir: string): MediaPolicyConfig {
  const configPath = join(rootDir, '.config', 'media-exceptions.json');
  const defaults: MediaPolicyConfig = {
    maxImageBytes: DEFAULT_MAX_IMAGE_BYTES,
    maxVideoBytes: DEFAULT_MAX_VIDEO_BYTES,
    exceptions: [],
  };
  if (!existsSync(configPath)) return defaults;

  const raw: unknown = JSON.parse(readFileSync(configPath, 'utf8'));
  if (!isRecord(raw)) {
    throw new Error('.config/media-exceptions.json must be a JSON object');
  }
  const maxImageBytes =
    raw.maxImageBytes === undefined ? defaults.maxImageBytes : raw.maxImageBytes;
  const maxVideoBytes =
    raw.maxVideoBytes === undefined ? defaults.maxVideoBytes : raw.maxVideoBytes;
  if (typeof maxImageBytes !== 'number' || !Number.isInteger(maxImageBytes) || maxImageBytes <= 0) {
    throw new Error('.config/media-exceptions.json: maxImageBytes must be a positive integer');
  }
  if (typeof maxVideoBytes !== 'number' || !Number.isInteger(maxVideoBytes) || maxVideoBytes <= 0) {
    throw new Error('.config/media-exceptions.json: maxVideoBytes must be a positive integer');
  }

  const exceptions: MediaExceptionEntry[] = [];
  if (raw.exceptions !== undefined) {
    if (!Array.isArray(raw.exceptions)) {
      throw new Error('.config/media-exceptions.json: exceptions must be an array');
    }
    for (const item of raw.exceptions) {
      if (!isRecord(item)) {
        throw new Error('.config/media-exceptions.json: each exception must be an object');
      }
      const hasPath = typeof item.path === 'string' && item.path.trim().length > 0;
      const hasPrefix = typeof item.prefix === 'string' && item.prefix.trim().length > 0;
      if (!hasPath && !hasPrefix) {
        throw new Error('.config/media-exceptions.json: exception requires non-empty path or prefix');
      }
      if (typeof item.reason !== 'string' || item.reason.trim().length === 0) {
        throw new Error('.config/media-exceptions.json: exception requires non-empty reason');
      }
      exceptions.push({
        ...(hasPath ? { path: normalizeRelPath(item.path as string) } : {}),
        ...(hasPrefix ? { prefix: normalizeRelPath(item.prefix as string) } : {}),
        reason: item.reason.trim(),
      });
    }
  }

  return { maxImageBytes, maxVideoBytes, exceptions };
}

function isExempted(relPath: string, exceptions: MediaExceptionEntry[]): boolean {
  const normalized = normalizeRelPath(relPath);
  return exceptions.some(
    (entry) =>
      (entry.path !== undefined && normalized === entry.path) ||
      (entry.prefix !== undefined && normalized.startsWith(entry.prefix)),
  );
}

export function evaluateMediaPaths(
  rootDir: string,
  relativePaths: string[],
  policy: MediaPolicyConfig = loadMediaPolicy(rootDir),
): MediaFinding[] {
  const findings: MediaFinding[] = [];
  for (const rawPath of relativePaths) {
    const relPath = normalizeRelPath(rawPath);
    const fullPath = join(rootDir, relPath);
    if (!existsSync(fullPath)) continue;
    const st = statSync(fullPath);
    if (!st.isFile()) continue;

    const ext = extname(relPath).toLowerCase();
    const exempted = isExempted(relPath, policy.exceptions);

    if (DISALLOWED_IMAGE_EXTS.has(ext)) {
      if (!exempted) {
        const suggestion = ext === '.gif' ? '.mp4 or .webm (or .webp)' : '.webp or .svg';
        findings.push({
          path: relPath,
          code: 'DISALLOWED_FORMAT',
          detail: `${ext} is disallowed by default; convert to ${suggestion} or declare an explicit exception in .config/media-exceptions.json`,
        });
      }
      continue;
    }

    if (ALLOWED_IMAGE_EXTS.has(ext) && st.size > policy.maxImageBytes && !exempted) {
      findings.push({
        path: relPath,
        code: 'OVERSIZED_IMAGE',
        detail: `image size ${st.size} bytes exceeds limit ${policy.maxImageBytes} bytes; compress or move outside Git`,
      });
      continue;
    }

    if (ALLOWED_VIDEO_EXTS.has(ext) && st.size > policy.maxVideoBytes && !exempted) {
      findings.push({
        path: relPath,
        code: 'OVERSIZED_VIDEO',
        detail: `video size ${st.size} bytes exceeds limit ${policy.maxVideoBytes} bytes; compress or host as a Release/external asset`,
      });
    }
  }
  return findings;
}

export function collectChangedFiles(rootDir: string, baseRef: string): string[] {
  const output = execFileSync(
    'git',
    ['diff', '--name-only', '--diff-filter=ACMR', `${baseRef}...HEAD`],
    { cwd: rootDir, encoding: 'utf8' },
  );
  return output
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    const rootDir = resolve(process.env.MEDIA_CHECK_ROOT ?? resolve(import.meta.dirname, '../..'));
    let baseRef: string | undefined;
    const explicitPaths: string[] = [];
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '--base' && args[i + 1]) {
        baseRef = args[++i];
      } else {
        explicitPaths.push(args[i]);
      }
    }
    const targetPaths =
      explicitPaths.length > 0 ? explicitPaths : collectChangedFiles(rootDir, baseRef ?? 'HEAD~1');
    const findings = evaluateMediaPaths(rootDir, targetPaths);
    if (findings.length > 0) {
      for (const finding of findings) {
        console.error(`media assets: FAIL [${finding.code}] ${finding.path}: ${finding.detail}`);
      }
      process.exitCode = 1;
    } else {
      console.log(`media assets: PASS (checked ${targetPaths.length} file(s))`);
    }
  } catch (error) {
    console.error('media assets: FAIL: ' + (error instanceof Error ? error.message : String(error)));
    process.exitCode = 1;
  }
}
