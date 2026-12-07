export const REPORT_FIELDS = [
  ['assessment_findings', 'Assessment findings'], ['observations', 'Nutritionist observations'], ['recommendations', 'Recommendations'], ['goals', 'Goals and targets'], ['follow_up', 'Follow-up instructions'],
] as const;
export type ReportContent = { assessment_findings?: string; observations?: string; recommendations?: string; goals?: string; follow_up?: string; meal_plan_id?: string };
export const MEAL_TYPES: [string, string][] = [['breakfast', 'Breakfast'], ['morning_snack', 'Morning snack'], ['lunch', 'Lunch'], ['afternoon_snack', 'Afternoon snack'], ['dinner', 'Dinner'], ['evening_snack', 'Evening snack'], ['other', 'Other']];
export const ACTIVITY: Record<string, string> = { sedentary: 'Sedentary', light: 'Lightly active', moderate: 'Moderately active', active: 'Active', very_active: 'Very active' };
