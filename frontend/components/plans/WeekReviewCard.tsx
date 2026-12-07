"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { api } from "../../lib/api";
import { getApiErrorMessage } from "../../lib/api-error";
import SessionLogForm from "./SessionLogForm";
import WeekExerciseRow from "./WeekExerciseRow";
import { useDeleteSession, useDeleteSessionExercise } from "./sessionActions";
import {
  type DaySession,
  type PlanDetail,
  type WeekReview,
  type WeekSessionReview,
} from "./types";

function sessionDraft(session: WeekSessionReview): DaySession {
  return {
    id: session.session_id,
    date: session.date,
    exercises: session.exercises.map((exercise) => ({
      exercise_id: exercise.exercise_id,
      name: exercise.name,
      sets: exercise.sets,
    })),
  };
}

function SessionEditor({
  planId,
  dayId,
  session,
  onClose,
}: {
  planId: number;
  dayId: number;
  session: WeekSessionReview;
  onClose: () => void;
}) {
  const planQuery = useQuery({
    queryKey: ["workoutPlan", planId],
    queryFn: async () => (await api.get(`/workouts/plans/${planId}`)).data as PlanDetail,
  });

  if (planQuery.error) {
    return <p className="mt-2 text-sm text-red-300">{getApiErrorMessage(planQuery.error)}</p>;
  }
  if (!planQuery.data) {
    return <p className="mt-2 text-sm text-zinc-300">Loading...</p>;
  }
  const day = planQuery.data.days.find((item) => item.id === dayId);
  if (!day) {
    return <p className="mt-2 text-sm text-zinc-300">This day is no longer in the plan.</p>;
  }
  return (
    <SessionLogForm
      planId={planId}
      day={day}
      session={sessionDraft(session)}
      onClose={onClose}
      className="mt-3 rounded border border-zinc-800 bg-zinc-950 p-3"
    />
  );
}

export default function WeekReviewCard({
  review,
  isLoading,
  error,
  editable = false,
}: {
  review: WeekReview | undefined;
  isLoading: boolean;
  error: unknown;
  editable?: boolean;
}) {
  const [editingSessionId, setEditingSessionId] = useState<number | null>(null);
  const [editingExerciseKey, setEditingExerciseKey] = useState<string | null>(null);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const deleteSession = useDeleteSession(() => setEditingSessionId(null));
  const deleteExercise = useDeleteSessionExercise(() => setEditingExerciseKey(null));
  const empty = !review || review.days.length === 0;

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
      ) : empty ? (
        <p className="mt-4 text-sm text-zinc-300">
          No sessions this week. Open a plan day and log the weights you lifted.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {review.days.map((day) => {
            const showActions = editable && day.plan_id != null;
            return (
            <div key={day.day_id} className="rounded border border-zinc-800 bg-zinc-950 p-3">
              <p className="text-sm font-medium text-zinc-100">
                Day: {day.day_name}
                {day.plan_name ? ` · ${day.plan_name}` : ""}
              </p>
              <div className="mt-3 space-y-3">
              {day.sessions.map((session) => {
                const editingSession = editingSessionId === session.session_id;
                const deletingSession =
                  deleteSession.isPending && deleteSession.variables?.sessionId === session.session_id;
                return (
                  <div
                    key={session.session_id}
                    className={
                      showActions
                        ? "grid grid-cols-[minmax(0,1fr)_3.25rem_4.75rem] items-baseline gap-x-3 rounded border border-zinc-800 bg-zinc-900 p-3"
                        : "grid grid-cols-1 rounded border border-zinc-800 bg-zinc-900 p-3"
                    }
                  >
                    <p className="text-sm text-zinc-200">{session.date}</p>
                    {showActions ? (
                      <button
                        type="button"
                        className="text-right text-xs text-zinc-300 hover:text-white"
                        onClick={() => {
                          setEditingExerciseKey(null);
                          setEditingSessionId(editingSession ? null : session.session_id);
                        }}
                      >
                        {editingSession ? "Close" : "Edit"}
                      </button>
                    ) : null}
                    {showActions ? (
                      <button
                        type="button"
                        className="text-right text-xs text-red-300 hover:text-red-200"
                        disabled={deletingSession}
                        onClick={() => {
                          if (!window.confirm("Delete this logged session?")) return;
                          deleteSession.mutate({
                            planId: day.plan_id as number,
                            dayId: day.day_id,
                            sessionId: session.session_id,
                          });
                        }}
                      >
                        {deletingSession ? "Deleting..." : "Delete"}
                      </button>
                    ) : null}
                    {editingSession && day.plan_id != null ? (
                      <div className="col-span-full">
                        <SessionEditor
                          planId={day.plan_id}
                          dayId={day.day_id}
                          session={session}
                          onClose={() => setEditingSessionId(null)}
                        />
                      </div>
                    ) : null}
                    {session.exercises.map((exercise) => {
                      const key = `${session.session_id}-${exercise.exercise_id}`;
                      const deleting =
                        deleteExercise.isPending &&
                        deleteExercise.variables?.sessionId === session.session_id &&
                        deleteExercise.variables?.exerciseId === exercise.exercise_id;
                      return (
                        <WeekExerciseRow
                          key={key}
                          exercise={exercise}
                          planId={day.plan_id}
                          dayId={day.day_id}
                          sessionId={session.session_id}
                          editable={editable}
                          editing={editingExerciseKey === key}
                          expanded={expandedKey === key}
                          deleting={deleting}
                          onToggleSets={() => setExpandedKey(expandedKey === key ? null : key)}
                          onEdit={() => {
                            setEditingSessionId(null);
                            setEditingExerciseKey(editingExerciseKey === key ? null : key);
                          }}
                          onDelete={() => {
                            if (day.plan_id == null) return;
                            if (!window.confirm(`Delete ${exercise.name} from this session?`)) return;
                            deleteExercise.mutate({
                              planId: day.plan_id,
                              dayId: day.day_id,
                              sessionId: session.session_id,
                              exerciseId: exercise.exercise_id,
                            });
                          }}
                          onCloseEdit={() => setEditingExerciseKey(null)}
                        />
                      );
                    })}
                  </div>
                );
              })}
              </div>
            </div>
            );
          })}
          {deleteSession.isError ? (
            <p className="text-sm text-red-300">{getApiErrorMessage(deleteSession.error)}</p>
          ) : null}
          {deleteExercise.isError ? (
            <p className="text-sm text-red-300">{getApiErrorMessage(deleteExercise.error)}</p>
          ) : null}
        </div>
      )}
    </div>
  );
}
