"use client";

import ExerciseSetsForm from "./ExerciseSetsForm";
import { formatKg, formatSets, type WeekExerciseReview } from "./types";

function progression(current: string | number, previous: string | number): string | null {
  const now = Number(current);
  const then = Number(previous);
  if (!Number.isFinite(now) || !Number.isFinite(then) || (now === 0 && then === 0)) return null;
  const delta = now - then;
  const sign = delta > 0 ? "+" : "";
  if (then === 0) return `${sign}${formatKg(delta)} kg`;
  const percent = Math.round((delta / then) * 100);
  return `${sign}${formatKg(delta)} kg (${sign}${percent}%)`;
}

export default function WeekExerciseRow({
  exercise,
  planId,
  dayId,
  sessionId,
  editable,
  editing,
  expanded,
  deleting,
  onToggleSets,
  onEdit,
  onDelete,
  onCloseEdit,
}: {
  exercise: WeekExerciseReview;
  planId: number | null;
  dayId: number;
  sessionId: number;
  editable: boolean;
  editing: boolean;
  expanded: boolean;
  deleting: boolean;
  onToggleSets: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onCloseEdit: () => void;
}) {
  const change = progression(exercise.this_week.volume, exercise.last_week.volume);
  const canEdit = editable && planId != null;

  return (
    <div className="col-span-full grid grid-cols-subgrid items-baseline gap-y-1 border-t border-zinc-800 pt-3">
      <button type="button" className="text-left text-sm font-medium text-zinc-100" onClick={onToggleSets}>
        {exercise.name}
      </button>
      {canEdit ? (
        <button type="button" className="text-right text-xs text-zinc-300 hover:text-white" onClick={onEdit}>
          {editing ? "Close" : "Edit"}
        </button>
      ) : null}
      {canEdit ? (
        <button
          type="button"
          className="text-right text-xs text-red-300 hover:text-red-200"
          disabled={deleting}
          onClick={onDelete}
        >
          {deleting ? "Deleting..." : "Delete"}
        </button>
      ) : null}
      <p className="col-start-1 text-sm text-zinc-300">
        This week {formatKg(exercise.this_week.volume)} kg · {exercise.this_week.sessions} session
        {exercise.this_week.sessions === 1 ? "" : "s"}
        {change ? (
          <span
            className={
              Number(exercise.this_week.volume) >= Number(exercise.last_week.volume)
                ? "text-emerald-300"
                : "text-amber-300"
            }
          >
            {` · ${change}`}
          </span>
        ) : null}
        {" · "}
        last week {formatKg(exercise.last_week.volume)} kg
      </p>
      {expanded && !editing ? (
        <div className="col-start-1 space-y-1 text-xs text-zinc-400">
          <p>This session: {formatSets(exercise.sets)}</p>
          {exercise.last_week_sets.map((entry) => (
            <p key={entry.date}>
              {entry.date}: {formatSets(entry.sets)}
            </p>
          ))}
        </div>
      ) : null}
      {editing && planId != null ? (
        <div className="col-span-full">
          <ExerciseSetsForm
            planId={planId}
            dayId={dayId}
            sessionId={sessionId}
            exerciseId={exercise.exercise_id}
            sets={exercise.sets}
            onClose={onCloseEdit}
          />
        </div>
      ) : null}
    </div>
  );
}
