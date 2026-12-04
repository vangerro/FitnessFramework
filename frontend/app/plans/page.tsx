"use client";

import PlansSection from "../../components/plans/PlansSection";
import ProtectedRoute from "../../components/ProtectedRoute";

export default function PlansPage() {
  return (
    <ProtectedRoute>
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold">Plans</h1>
        <PlansSection />
      </div>
    </ProtectedRoute>
  );
}
