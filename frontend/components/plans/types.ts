export type PrescribedSet = {
  set_number: number;
  reps: number;
  weight: string | number;
};

export type PlanExercise = {
  id: number;
  name: string;
  sets: PrescribedSet[];
};

export type PerformedExercise = {
  exercise_id: number;
  name: string;
  sets: PrescribedSet[];
};

export type DaySession = {
  id: number;
  date: string;
  exercises: PerformedExercise[];
};

export type PlanDay = {
  id: number;
  name: string;
  day_number: number;
  exercises: PlanExercise[];
  sessions: DaySession[];
};

export type PlanSummary = {
  id: number;
  name: string;
  day_count: number;
};

export type PlanDetail = {
  id: number;
  name: string;
  days: PlanDay[];
};

export type WeekStats = {
  sessions: number;
  top_weight: string | number | null;
  volume: string | number;
};

export type SetsOnDate = {
  date: string;
  sets: PrescribedSet[];
};

export type WeekExerciseReview = {
  exercise_id: number;
  name: string;
  sets: PrescribedSet[];
  this_week: WeekStats;
  last_week: WeekStats;
  last_week_sets: SetsOnDate[];
};

export type WeekSessionReview = {
  session_id: number;
  date: string;
  exercises: WeekExerciseReview[];
};

export type WeekDayReview = {
  plan_id: number | null;
  plan_name: string | null;
  day_id: number;
  day_name: string;
  sessions: WeekSessionReview[];
};

export type WeekReview = {
  week_start: string;
  week_end: string;
  days: WeekDayReview[];
};

export type SetDraft = { reps: string; weight: string };
export type ExerciseDraft = { key: number; name: string; sets: SetDraft[] };
export type DayDraft = { key: number; name: string; exercises: ExerciseDraft[] };
export type PlanDraft = { name: string; days: DayDraft[] };

let nextKey = 1;

export function newKey(): number {
  nextKey += 1;
  return nextKey;
}

export function blankSet(): SetDraft {
  return { reps: "", weight: "" };
}

export function blankExercise(): ExerciseDraft {
  return { key: newKey(), name: "", sets: [blankSet()] };
}

export function blankDay(): DayDraft {
  return { key: newKey(), name: "", exercises: [blankExercise()] };
}

export function blankPlan(): PlanDraft {
  return { name: "", days: [blankDay()] };
}

export function formatKg(value: string | number | null | undefined): string {
  if (value == null || value === "") return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return String(value);
  return Number.isInteger(number) ? String(number) : String(Math.round(number * 100) / 100);
}

export function formatSets(sets: Array<{ reps: number; weight: string | number }>): string {
  return sets.map((set) => `${set.reps}×${formatKg(set.weight)}kg`).join(", ");
}

export function parseReps(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const reps = Number(value);
  if (!Number.isInteger(reps) || reps < 1 || reps > 100) return null;
  return reps;
}

export function parseWeight(value: string): number | null {
  if (value.trim() === "") return null;
  const weight = Number(value);
  if (!Number.isFinite(weight) || weight < 0 || weight > 1000) return null;
  return weight;
}

export function draftIsReady(draft: PlanDraft): boolean {
  if (!draft.name.trim() || draft.days.length === 0) return false;
  return draft.days.every(
    (day) =>
      day.name.trim().length > 0 &&
      day.exercises.length > 0 &&
      day.exercises.every(
        (exercise) =>
          exercise.name.trim().length > 0 &&
          exercise.sets.length > 0 &&
          exercise.sets.every(
            (set) => parseReps(set.reps) !== null && parseWeight(set.weight) !== null
          )
      )
  );
}

export function draftToPayload(draft: PlanDraft) {
  return {
    name: draft.name.trim(),
    days: draft.days.map((day) => ({
      name: day.name.trim(),
      exercises: day.exercises.map((exercise) => ({
        name: exercise.name.trim(),
        sets: exercise.sets.map((set) => ({
          reps: parseReps(set.reps),
          weight: parseWeight(set.weight),
        })),
      })),
    })),
  };
}

export function planToDraft(plan: PlanDetail): PlanDraft {
  return {
    name: plan.name,
    days: plan.days.map((day) => ({
      key: newKey(),
      name: day.name,
      exercises: day.exercises.map((exercise) => ({
        key: newKey(),
        name: exercise.name,
        sets: exercise.sets.map((set) => ({
          reps: String(set.reps),
          weight: formatKg(set.weight),
        })),
      })),
    })),
  };
}
