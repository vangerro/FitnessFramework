"use client";

import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { api } from "../../lib/api";
import { getApiErrorMessage } from "../../lib/api-error";
import { isOnOrBeforeToday, todayIsoDate } from "../../lib/today";
import FormButton from "../Forms/FormButton";
import TextField from "../Forms/TextField";
import ExerciseSetFields from "./ExerciseSetFields";
import { sessionsPath, useRefreshWorkouts } from "./sessionActions";
import { parseReps, parseWeight, type DaySession, type PlanDay } from "./types";

type ActualSet = { reps: string; weight: string };
type ActualExercise = { exerciseId: number; name: string; sets: ActualSet[] };

function actualsFromDay(day: PlanDay, session?: DaySession): ActualExercise[] {
  const logged = new Map(
    (session?.exercises ?? []).map((exercise) => [exercise.exercise_id, exercise.sets])
  );
  return day.exercises.map((exercise) => ({
    exerciseId: exercise.id,
    name: exercise.name,
    sets: (logged.get(exercise.id) ?? exercise.sets).map((set) => ({
      reps: String(set.reps),
      weight: String(Number(set.weight)),
    })),
  }));
}

export default function SessionLogForm({
  planId,
  day,
  session,
  onClose,
  className = "",
}: {
  planId: number;
  day: PlanDay;
  session?: DaySession;
  onClose: () => void;
  className?: string;
}) {
  const refresh = useRefreshWorkouts();
  const [date, setDate] = useState(() => session?.date ?? todayIsoDate());
  const [actuals, setActuals] = useState(() => actualsFromDay(day, session));

  const canSave = useMemo(() => {
    if (!isOnOrBeforeToday(date) || actuals.length === 0) return false;
    return actuals.every(
      (exercise) =>
        exercise.sets.length > 0 &&
        exercise.sets.every((set) => parseReps(set.reps) !== null && parseWeight(set.weight) !== null)
    );
  }, [actuals, date]);

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        date,
        exercises: actuals.map((exercise) => ({
          exercise_id: exercise.exerciseId,
          sets: exercise.sets.map((set) => ({
            reps: parseReps(set.reps),
            weight: parseWeight(set.weight),
          })),
        })),
      };
      const path = sessionsPath(planId, day.id);
      if (session) {
        return (await api.put(`${path}/${session.id}`, payload)).data as DaySession;
      }
      return (await api.post(path, payload)).data as DaySession;
    },
    onSuccess: async () => {
      await refresh();
      onClose();
    },
  });

  return (
    <form
      className={`space-y-4 ${className}`}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <TextField
        label="Date"
        type="date"
        max={todayIsoDate()}
        value={date}
        onChange={(event) => setDate(event.target.value)}
        required
      />
      {actuals.map((exercise) => (
        <div key={exercise.exerciseId} className="space-y-2">
          <p className="text-sm font-medium text-zinc-100">{exercise.name}</p>
          <ExerciseSetFields
            sets={exercise.sets}
            onChange={(sets) =>
              setActuals((current) =>
                current.map((item) =>
                  item.exerciseId === exercise.exerciseId ? { ...item, sets } : item
                )
              )
            }
          />
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <FormButton type="submit" className="!w-auto" loading={save.isPending} disabled={!canSave}>
          {session ? "Update session" : "Save session"}
        </FormButton>
        <button
          type="button"
          className="text-sm text-zinc-400 hover:text-zinc-200"
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
      {save.isError ? (
        <p className="text-sm text-red-300">{getApiErrorMessage(save.error)}</p>
      ) : null}
    </form>
  );
}
