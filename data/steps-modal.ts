import type { WizardMode } from "@/data/place-wizard";

// Config for the wizard steps overview sheet (app/wizard-steps.tsx). The jump
// action + live state can't ride through route params, so the opener stashes a
// snapshot here and the route reads it (same pattern as the confirm sheet).
export interface StepsModalConfig {
  current: number;
  maxReached: number;
  mode: WizardMode;
  onJump: (step: number) => void;
}

let current: StepsModalConfig | null = null;

export function setStepsModal(config: StepsModalConfig): void {
  current = config;
}

export function getStepsModal(): StepsModalConfig | null {
  return current;
}
