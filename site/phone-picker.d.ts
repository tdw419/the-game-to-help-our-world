export interface PickerCandidate {
  id: string;
  title: string;
  points: number;
  verification: string;
  category: string;
}

export interface PickerMission extends PickerCandidate {
  effortLabel: string;
}

export const DEVICE_DOABLE_VERIFICATIONS: ReadonlySet<string>;
export function effortLabel(points: number): string | null;
export function isDeviceDoable(mission: PickerCandidate): boolean;
export function deviceDoableMissions(missions: readonly PickerCandidate[]): PickerMission[];
export function hashString(str: string): number;
export function mulberry32(seed: number): () => number;

export interface CreatePickerOptions {
  missions: readonly PickerMission[];
  dayKey: string;
  loggedIds?: readonly string[];
}

export interface PhonePicker {
  current(): PickerMission;
  next(): PickerMission;
  size: number;
  readonly cycle: number;
}

export function createPicker(options: CreatePickerOptions): PhonePicker;
