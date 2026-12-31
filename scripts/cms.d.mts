export interface ResolvedMission {
  id: string;
  title: string;
  points: number;
  verification: string;
  category: string;
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  code: string;
  path: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface BuildReport {
  outDir: string;
  validation: ValidationResult;
  fileCount: number;
  files: string[];
  manifestSha256: string;
  pixelSpec: {
    format: string;
    grid: { hilbertOrder: number; side: number; capacity: number; usedTiles: number };
    vcc: { manifestSha256: string; tileCount: number };
    tiles: { id: string; kind: string; x: number; y: number; hilbertIndex: number }[];
  };
}

export const REPO_ROOT: string;
export interface PhonePickerMission extends ResolvedMission {
  effortLabel: string;
}
export function renderPhonePickerConfig(missions: ResolvedMission[]): {
  version: string;
  rule: Record<string, unknown>;
  missions: PhonePickerMission[];
};
export function resolveMissionsFromProject(project: unknown): ResolvedMission[];
export function renderCatalogBlock(missions: ResolvedMission[]): string;
export function compilePointsJs(repoRoot?: string): Promise<string>;
export function compileGardenJs(repoRoot?: string): Promise<string>;
export function validateGhowContent(
  projectRoot?: string,
): Promise<{ project: Record<string, unknown>; validation: ValidationResult }>;
export function syncCatalog(
  repoRoot?: string,
): Promise<{
  missions: ResolvedMission[];
  tsChanged: boolean;
  jsChanged: boolean;
  gardenJsChanged: boolean;
}>;
export function buildGhowSite(options?: {
  repoRoot?: string;
  outDir?: string;
  clean?: boolean;
  generatedAt?: string;
}): Promise<BuildReport>;
