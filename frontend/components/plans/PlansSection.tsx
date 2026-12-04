"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "../../lib/api";
import { getApiErrorMessage } from "../../lib/api-error";
import { todayIsoDate } from "../../lib/today";
import FormButton from "../Forms/FormButton";
import NumberField from "../Forms/NumberField";
import TextField from "../Forms/TextField";
import PlanEditor from "./PlanEditor";
import WeekReviewCard from "./WeekReviewCard";
import {
  blankPlan,
  draftIsReady,
  draftToPayload,
  formatSets,
  parseReps,
  parseWeight,
  planToDraft,
  type DaySession,
  type PlanDay,
  type PlanDetail,
  type PlanDraft,
  type PlanSummary,
  type WeekReview,
} from "./types";

type ActualSet = { reps: string; weight: string };
type ActualExercise = { exerciseId: number; name: string; sets: ActualSet[] };

function actualsFromDay(day: PlanDay, session?: DaySession | null): ActualExercise[] {
  const logged = new Map(
    (session?.exercises ?? []).map((exercise) => [exercise.exercise_id, exercise.sets])
  );
  return day.exercises.map((exercise) => {
    const sets = logged.get(exercise.id) ?? exercise.sets;
    return {
      exerciseId: exercise.id,
      name: exercise.name,
      sets: sets.map((set) => ({
        reps: String(set.reps),
        weight: String(Number(set.weight)),
      })),
    };
  });
}

export default function PlansSection() {
  const queryClient = useQueryClient();
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [editor, setEditor] = useState<PlanDraft | null>(null);
  const [editingExisting, setEditingExisting] = useState(false);
  const [trackingDayId, setTrackingDayId] = useState<number | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<number | null>(null);
  const [trackDate, setTrackDate] = useState(todayIsoDate);
  const [actuals, setActuals] = useState<ActualExercise[]>([]);

  const plansQuery = useQuery({
    queryKey: ["workoutPlans"],
    queryFn: async () => (await api.get("/workouts/plans")).data as PlanSummary[],
  });

  const planQuery = useQuery({
    queryKey: ["workoutPlan", selectedPlanId],
    enabled: selectedPlanId !== null,
    queryFn: async () =>
      (await api.get(`/workouts/plans/${selectedPlanId}`)).data as PlanDetail,
  });

  const reviewQuery = useQuery({
    queryKey: ["workoutReview"],
    queryFn: async () => (await api.get("/workouts/review")).data as WeekReview,
  });

  useEffect(() => {
    if (selectedPlanId !== null || !plansQuery.data?.length) return;
    setSelectedPlanId(plansQuery.data[0].id);
  }, [plansQuery.data, selectedPlanId]);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["workoutPlans"] });
    await queryClient.invalidateQueries({ queryKey: ["workoutReview"] });
    if (selectedPlanId !== null) {
      await queryClient.invalidateQueries({ queryKey: ["workoutPlan", selectedPlanId] });
    }
  };

  const closeTracking = () => {
    setTrackingDayId(null);
    setEditingSessionId(null);
  };

  const savePlan = useMutation({
    mutationFn: async (draft: PlanDraft) => {
      const payload = draftToPayload(draft);
      if (editingExisting && selectedPlanId !== null) {
        return (await api.put(`/workouts/plans/${selectedPlanId}`, payload)).data as PlanDetail;
      }
      return (await api.post("/workouts/plans", payload)).data as PlanDetail;
    },
    onSuccess: async (plan) => {
      setSelectedPlanId(plan.id);
      setEditor(null);
      setEditingExisting(false);
      await refresh();
    },
  });

  const deletePlan = useMutation({
    mutationFn: async (planId: number) => {
      await api.delete(`/workouts/plans/${planId}`);
    },
    onSuccess: async () => {
      setSelectedPlanId(null);
      closeTracking();
      setEditor(null);
      await refresh();
    },
  });

  const sessionPayload = () => ({
    date: trackDate,
    exercises: actuals.map((exercise) => ({
      exercise_id: exercise.exerciseId,
      sets: exercise.sets.map((set) => ({
        reps: parseReps(set.reps),
        weight: parseWeight(set.weight),
      })),
    })),
  });

  const saveSession = useMutation({
    mutationFn: async () => {
      if (selectedPlanId === null || trackingDayId === null) return null;
      const path = `/workouts/plans/${selectedPlanId}/days/${trackingDayId}/sessions`;
      if (editingSessionId !== null) {
        return (await api.put(`${path}/${editingSessionId}`, sessionPayload())).data;
      }
      return (await api.post(path, sessionPayload())).data;
    },
    onSuccess: async () => {
      closeTracking();
      await refresh();
    },
  });

  const deleteSession = useMutation({
    mutationFn: async () => {
      if (selectedPlanId === null || trackingDayId === null || editingSessionId === null) {
        return;
      }
      await api.delete(
        `/workouts/plans/${selectedPlanId}/days/${trackingDayId}/sessions/${editingSessionId}`
      );
    },
    onSuccess: async () => {
      closeTracking();
      await refresh();
    },
  });

  const plan = planQuery.data;
  const canSaveSession = useMemo(() => {
    if (!trackDate || actuals.length === 0) return false;
    return actuals.every(
      (exercise) =>
        exercise.sets.length > 0 &&
        exercise.sets.every((set) => parseReps(set.reps) !== null && parseWeight(set.weight) !== null)
    );
  }, [actuals, trackDate]);

  const openNewSession = (dayId: number) => {
    const day = plan?.days.find((item) => item.id === dayId);
    if (!day) return;
    setEditor(null);
    setTrackingDayId(dayId);
    setEditingSessionId(null);
    setTrackDate(todayIsoDate());
    setActuals(actualsFromDay(day));
  };

  const openEditSession = (dayId: number, session: DaySession) => {
    const day = plan?.days.find((item) => item.id === dayId);
    if (!day) return;
    setEditor(null);
    setTrackingDayId(dayId);
    setEditingSessionId(session.id);
    setTrackDate(session.date);
    setActuals(actualsFromDay(day, session));
  };

  return (
    <div className="space-y-6">
      <WeekReviewCard
        review={reviewQuery.data}
        isLoading={reviewQuery.isLoading}
        error={reviewQuery.error}
      />

      <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-medium">Plans</h2>
          <button
            type="button"
            className="rounded bg-zinc-800 px-3 py-2 text-sm text-zinc-100 hover:bg-zinc-700"
            onClick={() => {
              setEditor(blankPlan());
              setEditingExisting(false);
              closeTracking();
            }}
          >
            New plan
          </button>
        </div>

        {plansQuery.isLoading ? (
          <p className="text-sm text-zinc-300">Loading...</p>
        ) : plansQuery.error ? (
          <p className="text-sm text-red-300">{getApiErrorMessage(plansQuery.error)}</p>
        ) : plansQuery.data?.length ? (
          <div className="mb-4 flex flex-wrap gap-2">
            {plansQuery.data.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedPlanId(item.id);
                  setEditor(null);
                  closeTracking();
                }}
                className={
                  selectedPlanId === item.id
                    ? "rounded bg-brand px-3 py-1.5 text-sm text-white"
                    : "rounded bg-zinc-800 px-3 py-1.5 text-sm text-zinc-200"
                }
              >
                {item.name}
              </button>
            ))}
          </div>
        ) : editor ? null : (
          <p className="text-sm text-zinc-300">
            Write a plan with the days you train. Each day keeps the exercises, sets, and weights
            you want to hit.
          </p>
        )}

        {editor ? (
          <div className="mt-4">
            <PlanEditor
              draft={editor}
              onChange={setEditor}
              loading={savePlan.isPending}
              submitLabel={editingExisting ? "Save plan" : "Create plan"}
              onCancel={() => setEditor(null)}
              onSubmit={() => {
                if (!draftIsReady(editor)) return;
                savePlan.mutate(editor);
              }}
            />
            {!draftIsReady(editor) ? (
              <p className="mt-3 text-sm text-zinc-400">
                Name the plan, each day, and each exercise, and fill every set.
              </p>
            ) : null}
            {savePlan.isError ? (
              <p className="mt-3 text-sm text-red-300">{getApiErrorMessage(savePlan.error)}</p>
            ) : null}
          </div>
        ) : null}

        {!editor && plan ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                className="text-sm text-zinc-300 hover:text-white"
                onClick={() => {
                  setEditor(planToDraft(plan));
                  setEditingExisting(true);
                  closeTracking();
                }}
              >
                Edit plan
              </button>
              <button
                type="button"
                className="text-sm text-red-300 hover:text-red-200"
                onClick={() => {
                  if (!window.confirm("Delete this plan and its logged sessions?")) return;
                  deletePlan.mutate(plan.id);
                }}
              >
                Delete plan
              </button>
            </div>
            {deletePlan.isError ? (
              <p className="text-sm text-red-300">{getApiErrorMessage(deletePlan.error)}</p>
            ) : null}

            {plan.days.map((day) => {
              const open = trackingDayId === day.id;
              const editing = open && editingSessionId !== null;
              return (
                <div key={day.id} className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 text-left"
                    onClick={() => (open && !editingSessionId ? closeTracking() : openNewSession(day.id))}
                  >
                    <span className="text-sm font-medium text-zinc-100">
                      Day {day.day_number}: {day.name}
                    </span>
                    <span className="text-xs text-zinc-400">
                      {open && !editingSessionId ? "Close" : "Log weights"}
                    </span>
                  </button>
                  <div className="mt-2 space-y-1">
                    {day.exercises.map((exercise) => (
                      <p key={exercise.id} className="text-sm text-zinc-300">
                        {exercise.name}: {formatSets(exercise.sets)}
                      </p>
                    ))}
                  </div>

                  {open ? (
                    <form
                      className="mt-4 space-y-4 border-t border-zinc-800 pt-4"
                      onSubmit={(event) => {
                        event.preventDefault();
                        saveSession.mutate();
                      }}
                    >
                      <p className="text-sm text-zinc-300">
                        {editing ? "Edit session" : "New session"}
                      </p>
                      <TextField
                        label="Date"
                        type="date"
                        value={trackDate}
                        onChange={(event) => setTrackDate(event.target.value)}
                        required
                      />
                      {actuals.map((exercise) => (
                        <div key={exercise.exerciseId} className="space-y-2">
                          <p className="text-sm font-medium text-zinc-100">{exercise.name}</p>
                          {exercise.sets.map((set, setIndex) => (
                            <div
                              key={`${exercise.exerciseId}-${setIndex}`}
                              className="grid grid-cols-2 gap-2"
                            >
                              <NumberField
                                label={`Set ${setIndex + 1} reps`}
                                value={set.reps}
                                inputMode="numeric"
                                min={1}
                                max={100}
                                step={1}
                                onChange={(event) =>
                                  setActuals((current) =>
                                    current.map((item) =>
                                      item.exerciseId !== exercise.exerciseId
                                        ? item
                                        : {
                                            ...item,
                                            sets: item.sets.map((entry, index) =>
                                              index === setIndex
                                                ? { ...entry, reps: event.target.value }
                                                : entry
                                            ),
                                          }
                                    )
                                  )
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
                                  setActuals((current) =>
                                    current.map((item) =>
                                      item.exerciseId !== exercise.exerciseId
                                        ? item
                                        : {
                                            ...item,
                                            sets: item.sets.map((entry, index) =>
                                              index === setIndex
                                                ? { ...entry, weight: event.target.value }
                                                : entry
                                            ),
                                          }
                                    )
                                  )
                                }
                                required
                              />
                            </div>
                          ))}
                        </div>
                      ))}
                      <div className="flex flex-wrap items-center gap-3">
                        <FormButton
                          type="submit"
                          className="!w-auto"
                          loading={saveSession.isPending}
                          disabled={!canSaveSession}
                        >
                          {editing ? "Update session" : "Save session"}
                        </FormButton>
                        {editing ? (
                          <button
                            type="button"
                            className="text-sm text-red-300 hover:text-red-200"
                            disabled={deleteSession.isPending}
                            onClick={() => {
                              if (!window.confirm("Delete this logged session?")) return;
                              deleteSession.mutate();
                            }}
                          >
                            {deleteSession.isPending ? "Deleting..." : "Delete session"}
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="text-sm text-zinc-400 hover:text-zinc-200"
                          onClick={closeTracking}
                        >
                          Cancel
                        </button>
                      </div>
                      {saveSession.isError ? (
                        <p className="text-sm text-red-300">{getApiErrorMessage(saveSession.error)}</p>
                      ) : null}
                      {deleteSession.isError ? (
                        <p className="text-sm text-red-300">{getApiErrorMessage(deleteSession.error)}</p>
                      ) : null}
                    </form>
                  ) : null}

                  {day.sessions.length ? (
                    <div className="mt-3 space-y-1 border-t border-zinc-800 pt-3">
                      {day.sessions.map((session) => {
                        const active = editingSessionId === session.id;
                        return (
                          <button
                            key={session.id}
                            type="button"
                            className={
                              active
                                ? "block w-full text-left text-xs text-brand"
                                : "block w-full text-left text-xs text-zinc-400 hover:text-zinc-200"
                            }
                            onClick={() => openEditSession(day.id, session)}
                          >
                            {session.date}
                            {": "}
                            {session.exercises
                              .map((exercise) => `${exercise.name} ${formatSets(exercise.sets)}`)
                              .join(" · ")}
                          </button>
                        );
                      })}
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}

        {!editor && selectedPlanId !== null && planQuery.isLoading ? (
          <p className="text-sm text-zinc-300">Loading plan...</p>
        ) : null}
        {planQuery.error ? (
          <p className="text-sm text-red-300">{getApiErrorMessage(planQuery.error)}</p>
        ) : null}
      </div>
    </div>
  );
}
