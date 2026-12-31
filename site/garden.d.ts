export interface GardenEntry {
  missionId: string;
  amount: number;
  day: string;
}

export interface GardenMountOptions {
  section: HTMLElement;
  tiles: HTMLElement;
  storage: Storage;
  dayKey: () => string;
}

export interface GardenHandle {
  refresh(): void;
}

export function loadLedgerEntries(storage: Storage): GardenEntry[];
export function renderGardenTiles(
  tilesRoot: HTMLElement,
  layout: { tiles: Array<Record<string, unknown>>; bloomCount: number },
  unit?: number,
): void;
export function mountGarden(options: GardenMountOptions): GardenHandle;
