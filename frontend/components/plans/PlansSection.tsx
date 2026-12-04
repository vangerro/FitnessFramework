"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";

import { api } from "../../lib/api";
import { getApiErrorMessage } from "../../lib/api-error";
import PlanEditor from "./PlanEditor";
import SessionLogForm from "./SessionLogForm";
import WeekReviewCard from "./WeekReviewCard";
import { useDeleteSession, useRefreshWorkouts } from "./sessionActions";
import {
  blankPlan,
  draftIsReady,
  draftToPayload,
  formatSets,
  planToDraft,
  type PlanDetail,
  type PlanDraft,
  type PlanSummary,
  type WeekReview,
} from "./types";

export default function PlansSection() {
  const refresh = useRefreshWorkouts();
  const [selectedPlanId, setSelectedPlanId] = useState<number | null>(null);
  const [editor, setEditor] = useState<PlanDraft | null>(null);
  const [editingExisting, setEditingExisting] = useState(false);
  const [loggingDayId, setLoggingDayId] = useState<number | null>(null);
  const [editingSessionId, setEditingSessionId] = useState<number | null>(null);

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

  const closeSessionForms = () => {
    setLoggingDayId(null);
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
      closeSessionForms();
      setEditor(null);
      await refresh();
    },
  });

  const deleteSession = useDeleteSession(({ sessionId }) => {
    if (editingSessionId === sessionId) setEditingSessionId(null);
  });

  const plan = planQuery.data;

  return (
    <div className="space-y-6">
      <WeekReviewCard
        review={reviewQuery.data}
        isLoading={reviewQuery.isLoading}
        error={reviewQuery.error}
        editable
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
              closeSessionForms();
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
                  closeSessionForms();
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
                  closeSessionForms();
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
              const logging = loggingDayId === day.id;
              return (
                <div key={day.id} className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 text-left"
                    onClick={() => {
                      setEditingSessionId(null);
                      setLoggingDayId(logging ? null : day.id);
                    }}
                  >
                    <span className="text-sm font-medium text-zinc-100">
                      Day {day.day_number}: {day.name}
                    </span>
                    <span className="text-xs text-zinc-400">{logging ? "Close" : "Log weights"}</span>
                  </button>
                  <div className="mt-2 space-y-1">
                    {day.exercises.map((exercise) => (
                      <p key={exercise.id} className="text-sm text-zinc-300">
                        {exercise.name}: {formatSets(exercise.sets)}
                      </p>
                    ))}
                  </div>

                  {logging ? (
                    <SessionLogForm
                      planId={plan.id}
                      day={day}
                      onClose={() => setLoggingDayId(null)}
                      className="mt-4 border-t border-zinc-800 pt-4"
                    />
                  ) : null}

                  {day.sessions.length ? (
                    <div className="mt-3 space-y-2 border-t border-zinc-800 pt-3">
                      {day.sessions.map((session) => {
                        const editing = editingSessionId === session.id;
                        const deleting =
                          deleteSession.isPending &&
                          deleteSession.variables?.sessionId === session.id;
                        return (
                          <div key={session.id}>
                            <div className="flex items-start justify-between gap-3">
                              <p className="text-xs text-zinc-400">
                                {session.date}
                                {": "}
                                {session.exercises
                                  .map((exercise) => `${exercise.name} ${formatSets(exercise.sets)}`)
                                  .join(" · ")}
                              </p>
                              <div className="flex shrink-0 gap-3">
                                <button
                                  type="button"
                                  className="text-xs text-zinc-300 hover:text-white"
                                  onClick={() => {
                                    setLoggingDayId(null);
                                    setEditingSessionId(editing ? null : session.id);
                                  }}
                                >
                                  {editing ? "Close" : "Edit"}
                                </button>
                                <button
                                  type="button"
                                  className="text-xs text-red-300 hover:text-red-200"
                                  disabled={deleting}
                                  onClick={() => {
                                    if (!window.confirm("Delete this logged session?")) return;
                                    deleteSession.mutate({
                                      planId: plan.id,
                                      dayId: day.id,
                                      sessionId: session.id,
                                    });
                                  }}
                                >
                                  {deleting ? "Deleting..." : "Delete"}
                                </button>
                              </div>
                            </div>
                            {editing ? (
                              <SessionLogForm
                                key={session.id}
                                planId={plan.id}
                                day={day}
                                session={session}
                                onClose={() => setEditingSessionId(null)}
                                className="mt-3 rounded border border-zinc-800 bg-zinc-900 p-3"
                              />
                            ) : null}
                          </div>
                        );
                      })}
                      {deleteSession.isError ? (
                        <p className="text-xs text-red-300">
                          {getApiErrorMessage(deleteSession.error)}
                        </p>
                      ) : null}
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
