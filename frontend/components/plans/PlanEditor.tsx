import FormButton from "../Forms/FormButton";
import NumberField from "../Forms/NumberField";
import TextField from "../Forms/TextField";
import {
  blankDay,
  blankExercise,
  blankSet,
  draftIsReady,
  type DayDraft,
  type ExerciseDraft,
  type PlanDraft,
  type SetDraft,
} from "./types";

export default function PlanEditor({
  draft,
  onChange,
  onSubmit,
  onCancel,
  loading,
  submitLabel,
}: {
  draft: PlanDraft;
  onChange: (draft: PlanDraft) => void;
  onSubmit: () => void;
  onCancel: () => void;
  loading: boolean;
  submitLabel: string;
}) {
  const updateDay = (key: number, patch: Partial<DayDraft>) => {
    onChange({
      ...draft,
      days: draft.days.map((day) => (day.key === key ? { ...day, ...patch } : day)),
    });
  };

  const updateExercise = (dayKey: number, exerciseKey: number, patch: Partial<ExerciseDraft>) => {
    onChange({
      ...draft,
      days: draft.days.map((day) => {
        if (day.key !== dayKey) return day;
        return {
          ...day,
          exercises: day.exercises.map((exercise) =>
            exercise.key === exerciseKey ? { ...exercise, ...patch } : exercise
          ),
        };
      }),
    });
  };

  const updateSet = (
    dayKey: number,
    exerciseKey: number,
    setIndex: number,
    patch: Partial<SetDraft>
  ) => {
    const day = draft.days.find((item) => item.key === dayKey);
    const exercise = day?.exercises.find((item) => item.key === exerciseKey);
    if (!exercise) return;
    updateExercise(dayKey, exerciseKey, {
      sets: exercise.sets.map((set, index) => (index === setIndex ? { ...set, ...patch } : set)),
    });
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <TextField
        label="Plan name"
        value={draft.name}
        onChange={(event) => onChange({ ...draft, name: event.target.value })}
        placeholder="Upper lower"
        maxLength={120}
        required
      />

      {draft.days.map((day, dayIndex) => (
        <div key={day.key} className="space-y-3 rounded border border-zinc-800 bg-zinc-950 p-3">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium text-zinc-200">Day {dayIndex + 1}</p>
            {draft.days.length > 1 ? (
              <button
                type="button"
                className="text-sm text-red-300 hover:text-red-200"
                onClick={() =>
                  onChange({ ...draft, days: draft.days.filter((item) => item.key !== day.key) })
                }
              >
                Remove day
              </button>
            ) : null}
          </div>
          <TextField
            label="Day name"
            value={day.name}
            onChange={(event) => updateDay(day.key, { name: event.target.value })}
            placeholder="Push"
            maxLength={120}
            required
          />

          {day.exercises.map((exercise, exerciseIndex) => (
            <div key={exercise.key} className="space-y-3 rounded border border-zinc-800 p-3">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm text-zinc-300">Exercise {exerciseIndex + 1}</p>
                {day.exercises.length > 1 ? (
                  <button
                    type="button"
                    className="text-sm text-red-300 hover:text-red-200"
                    onClick={() =>
                      updateDay(day.key, {
                        exercises: day.exercises.filter((item) => item.key !== exercise.key),
                      })
                    }
                  >
                    Remove
                  </button>
                ) : null}
              </div>
              <TextField
                label="Exercise"
                value={exercise.name}
                onChange={(event) =>
                  updateExercise(day.key, exercise.key, { name: event.target.value })
                }
                placeholder="Bench press"
                maxLength={120}
                required
              />
              {exercise.sets.map((set, setIndex) => (
                <div key={`${exercise.key}-${setIndex}`} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                  <NumberField
                    label={`Set ${setIndex + 1} reps`}
                    value={set.reps}
                    inputMode="numeric"
                    min={1}
                    max={100}
                    step={1}
                    onChange={(event) =>
                      updateSet(day.key, exercise.key, setIndex, { reps: event.target.value })
                    }
                    required
                  />
                  <NumberField
                    label={`Set ${setIndex + 1} kg`}
                    value={set.weight}
                    inputMode="decimal"
                    min={0}
                    max={1000}
                    step="0.5"
                    onChange={(event) =>
                      updateSet(day.key, exercise.key, setIndex, { weight: event.target.value })
                    }
                    required
                  />
                  {exercise.sets.length > 1 ? (
                    <button
                      type="button"
                      className="mb-2 text-sm text-red-300 hover:text-red-200"
                      onClick={() =>
                        updateExercise(day.key, exercise.key, {
                          sets: exercise.sets.filter((_, index) => index !== setIndex),
                        })
                      }
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              ))}
              <button
                type="button"
                className="text-sm text-zinc-300 hover:text-white"
                onClick={() =>
                  updateExercise(day.key, exercise.key, { sets: [...exercise.sets, blankSet()] })
                }
              >
                Add set
              </button>
            </div>
          ))}

          <button
            type="button"
            className="text-sm text-zinc-300 hover:text-white"
            onClick={() => updateDay(day.key, { exercises: [...day.exercises, blankExercise()] })}
          >
            Add exercise
          </button>
        </div>
      ))}

      <button
        type="button"
        className="text-sm text-zinc-300 hover:text-white"
        onClick={() => onChange({ ...draft, days: [...draft.days, blankDay()] })}
      >
        Add day
      </button>

      <div className="flex flex-wrap gap-3">
        <FormButton type="submit" className="!w-auto" loading={loading} disabled={!draftIsReady(draft)}>
          {submitLabel}
        </FormButton>
        <button
          type="button"
          className="rounded px-4 py-2 text-sm text-zinc-300 hover:text-white"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
