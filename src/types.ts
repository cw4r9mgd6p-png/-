export type ShiftType = 'ช' | 'บ' | 'ด' | 'O' | 'พ' | 'อบ' | 'ศ';

export interface StaffMember {
  id: string;
  order: number; // 1-15
  name: string;
  position: string;
  colorGroup: 'green' | 'blue' | 'orange';
  isNewGrad?: boolean; // 14, 15 is new grad
  morningOnly?: boolean; // 1, 2, 14, 15 are morning only
}

export interface DaySchedule {
  [staffId: string]: ShiftType;
}

export interface DynamicRule {
  id: string;
  name: string;
  type: 'max_consecutive_work' | 'max_consecutive_night' | 'no_combination_staff' | 'shift_sequence_forbidden' | 'shift_requirement' | 'custom_staff_off';
  isEnabled: boolean;
  params: any;
}

export interface RuleViolation {
  id: string;
  type: 'error' | 'warning';
  message: string;
  date?: number; // 1-indexed day of month
  staffId?: string;
  ruleId?: string;
}

export interface ScheduleSummary {
  off: number;
  morning: number;
  afternoon: number;
  night: number;
  leave: number;
  training: number;
  totalShifts: number;
}
