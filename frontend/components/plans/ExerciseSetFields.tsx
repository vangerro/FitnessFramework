"use client";

import NumberField from "../Forms/NumberField";
import type { SetDraft } from "./types";

export default function ExerciseSetFields({
  sets,
  onChange,
}: {
  sets: SetDraft[];
  onChange: (sets: SetDraft[]) => void;
}) {
  const update = (index: number, field: keyof SetDraft, value: string) => {
    onChange(sets.map((set, setIndex) => (setIndex === index ? { ...set, [field]: value } : set)));
  };

  return (
    <div className="space-y-2">
      {sets.map((set, index) => (
        <div key={index} className="grid grid-cols-2 gap-2">
          <NumberField
            label={`Set ${index + 1} reps`}
            value={set.reps}
            inputMode="numeric"
            min={1}
            max={100}
            step={1}
            onChange={(event) => update(index, "reps", event.target.value)}
            required
          />
          <NumberField
            label={`Set ${index + 1} kg`}
            value={set.weight}
            inputMode="decimal"
            min={0}
            max={1000}
            step="0.5"
            onChange={(event) => update(index, "weight", event.target.value)}
            required
          />
        </div>
      ))}
    </div>
  );
}
