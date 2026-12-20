
export enum StepCategory {
  VALUE_ADDED = 'Value-Added',
  INCIDENTAL_WASTE = 'Incidental Waste',
  WASTE = 'Waste',
}

export interface ProcessStep {
  startTime: string;
  endTime: string;
  description: string;
  category: StepCategory;
  wasteType: string; // e.g., 'Motion', 'Waiting', or 'N/A'
  suggestion: string;
}
