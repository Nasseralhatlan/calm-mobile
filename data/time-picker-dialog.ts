// Config for the shared time-picker sheet (app/time-picker.tsx). The picked
// "HH:MM" is returned via the callback (can't go through route params).
export interface TimePickerConfig {
  title: string;
  value: string | null; // "HH:MM"
  onPick: (time: string) => void;
}

let current: TimePickerConfig | null = null;

export function setTimePicker(config: TimePickerConfig): void {
  current = config;
}

export function getTimePicker(): TimePickerConfig | null {
  return current;
}
