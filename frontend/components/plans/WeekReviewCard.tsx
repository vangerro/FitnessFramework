import { getApiErrorMessage } from "../../lib/api-error";
import { formatKg, type WeekReview } from "./types";

export default function WeekReviewCard({
  review,
  isLoading,
  error,
}: {
  review: WeekReview | undefined;
  isLoading: boolean;
  error: unknown;
}) {
  return (
    <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
      <h2 className="text-lg font-medium">This week</h2>
      {review ? (
        <p className="mt-1 text-sm text-zinc-400">
          {review.week_start} – {review.week_end}
        </p>
      ) : null}

      {isLoading ? (
        <p className="mt-4 text-sm text-zinc-300">Loading...</p>
      ) : error ? (
        <p className="mt-4 text-sm text-red-300">{getApiErrorMessage(error)}</p>
      ) : !review || (review.logged_days.length === 0 && review.exercises.length === 0) ? (
        <p className="mt-4 text-sm text-zinc-300">
          No sessions this week. Open a plan day and log the weights you lifted.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {review.logged_days.length ? (
            <ul className="space-y-1">
              {review.logged_days.map((day, index) => (
                <li key={`${day.date}-${day.day_name}-${index}`} className="text-sm text-zinc-200">
                  {day.date} · {day.plan_name ? `${day.plan_name} · ` : ""}
                  {day.day_name}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-zinc-300">Nothing logged this week yet.</p>
          )}

          {review.exercises.length ? (
            <div className="space-y-2">
              {review.exercises.map((exercise) => {
                const current = exercise.this_week.top_weight;
                const previous = exercise.last_week.top_weight;
                const delta =
                  current != null && previous != null ? Number(current) - Number(previous) : null;
                return (
                  <div
                    key={exercise.name}
                    className="rounded border border-zinc-800 bg-zinc-950 px-3 py-2"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="text-sm font-medium text-zinc-100">{exercise.name}</p>
                      {delta != null && Number.isFinite(delta) ? (
                        <p className={delta >= 0 ? "text-sm text-emerald-300" : "text-sm text-amber-300"}>
                          {delta > 0 ? "+" : ""}
                          {formatKg(delta)} kg
                        </p>
                      ) : null}
                    </div>
                    <p className="mt-1 text-sm text-zinc-300">
                      This week {exercise.this_week.top_weight == null ? "—" : `${formatKg(exercise.this_week.top_weight)} kg`}
                      {" · "}
                      last week {exercise.last_week.top_weight == null ? "—" : `${formatKg(exercise.last_week.top_weight)} kg`}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Volume {formatKg(exercise.this_week.volume)} kg ·{" "}
                      {exercise.this_week.sessions} session
                      {exercise.this_week.sessions === 1 ? "" : "s"}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
