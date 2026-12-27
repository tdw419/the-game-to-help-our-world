export interface OpeningStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface OpeningFlowButton {
  label: string;
  target?: string;
  action?: 'dismiss' | 'log_selected' | 'reshuffle';
  href?: string;
}

export interface OpeningFlowState {
  heading?: string;
  subline?: string;
  proof?: string;
  showMissionCard?: boolean;
  buttons?: OpeningFlowButton[];
}

export interface OpeningFlow {
  version: string;
  initialState: string;
  exitStates: string[];
  states: Record<string, OpeningFlowState>;
}

export interface OpeningRecord {
  dismissed: boolean;
}

export interface OpeningView {
  name: string;
  heading: string;
  subline: string;
  proof: string;
  showMissionCard: boolean;
  buttons: OpeningFlowButton[];
}

export interface PickerMission {
  id: string;
  title: string;
  points: number;
  verification: string;
  category: string;
  effortLabel: string;
}

export interface MountOpeningOptions {
  root: HTMLElement;
  flow: OpeningFlow;
  storage: OpeningStorage;
  pickMission?: () => PickerMission | null;
  onLog?: (mission: PickerMission) => void;
  onDismiss?: () => void;
  documentRef?: Document;
}

export interface OpeningHandle {
  readonly stateName: string;
  readonly finished: boolean;
}

export const STORAGE_KEY: string;
export function loadRecord(storage: OpeningStorage): OpeningRecord;
export function dismissOpening(storage: OpeningStorage): void;
export function shouldShowOpening(storage: OpeningStorage): boolean;
export function transitionTarget(
  flow: OpeningFlow,
  stateName: string,
  button: OpeningFlowButton | undefined,
): string | null;
export function renderOpeningState(flow: OpeningFlow, stateName: string): OpeningView;
export function mountOpening(options: MountOpeningOptions): OpeningHandle | null;
