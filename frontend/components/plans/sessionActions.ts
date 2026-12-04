"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { api } from "../../lib/api";

export type SessionRef = { planId: number; dayId: number; sessionId: number };

export function sessionsPath(planId: number, dayId: number): string {
  return `/workouts/plans/${planId}/days/${dayId}/sessions`;
}

export function useRefreshWorkouts() {
  const queryClient = useQueryClient();
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["workoutPlans"] }),
      queryClient.invalidateQueries({ queryKey: ["workoutPlan"] }),
      queryClient.invalidateQueries({ queryKey: ["workoutReview"] }),
    ]);
  };
}

export function useDeleteSession(onDeleted?: (ref: SessionRef) => void) {
  const refresh = useRefreshWorkouts();
  return useMutation({
    mutationFn: async ({ planId, dayId, sessionId }: SessionRef) => {
      await api.delete(`${sessionsPath(planId, dayId)}/${sessionId}`);
    },
    onSuccess: async (_data, ref) => {
      onDeleted?.(ref);
      await refresh();
    },
  });
}

export type SessionExerciseRef = SessionRef & { exerciseId: number };

export function useDeleteSessionExercise(onDeleted?: (ref: SessionExerciseRef) => void) {
  const refresh = useRefreshWorkouts();
  return useMutation({
    mutationFn: async ({ planId, dayId, sessionId, exerciseId }: SessionExerciseRef) => {
      await api.delete(`${sessionsPath(planId, dayId)}/${sessionId}/exercises/${exerciseId}`);
    },
    onSuccess: async (_data, ref) => {
      onDeleted?.(ref);
      await refresh();
    },
  });
}
