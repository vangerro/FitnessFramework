"use client";

import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";

import { api } from "../../lib/api";
import { getApiErrorMessage } from "../../lib/api-error";
import FormButton from "../Forms/FormButton";
import ExerciseSetFields from "./ExerciseSetFields";
import { sessionsPath, useRefreshWorkouts } from "./sessionActions";
import { parseReps, parseWeight, type PrescribedSet } from "./types";

export default function ExerciseSetsForm({
  planId,
  dayId,
  sessionId,
  exerciseId,
  sets,
  onClose,
}: {
  planId: number;
  dayId: number;
  sessionId: number;
  exerciseId: number;
  sets: PrescribedSet[];
  onClose: () => void;
}) {
  const refresh = useRefreshWorkouts();
  const [draft, setDraft] = useState(() =>
    sets.map((set) => ({ reps: String(set.reps), weight: String(Number(set.weight)) }))
  );
  const canSave = useMemo(
    () =>
      draft.length > 0 &&
      draft.every((set) => parseReps(set.reps) !== null && parseWeight(set.weight) !== null),
    [draft]
  );

  const save = useMutation({
    mutationFn: async () => {
      await api.put(`${sessionsPath(planId, dayId)}/${sessionId}/exercises/${exerciseId}`, {
        sets: draft.map((set) => ({
          reps: parseReps(set.reps),
          weight: parseWeight(set.weight),
        })),
      });
    },
    onSuccess: async () => {
      await refresh();
      onClose();
    },
  });

  return (
    <form
      className="mt-3 space-y-3 rounded border border-zinc-800 bg-zinc-950 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate();
      }}
    >
      <ExerciseSetFields sets={draft} onChange={setDraft} />
      <div className="flex flex-wrap items-center gap-3">
        <FormButton type="submit" className="!w-auto" loading={save.isPending} disabled={!canSave}>
          Update exercise
        </FormButton>
        <button type="button" className="text-sm text-zinc-400 hover:text-zinc-200" onClick={onClose}>
          Cancel
        </button>
      </div>
      {save.isError ? <p className="text-sm text-red-300">{getApiErrorMessage(save.error)}</p> : null}
    </form>
  );
}
