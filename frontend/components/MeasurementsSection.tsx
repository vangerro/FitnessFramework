"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "../lib/api";
import { getApiErrorMessage } from "../lib/api-error";
import {
  CIRCUMFERENCE_FIELDS,
  formatCircumference,
  measurementNumber,
  type CircumferenceEntry,
  type CircumferenceKey,
} from "../lib/measurements";
import { isOnOrBeforeToday, todayIsoDate } from "../lib/today";
import CircumferenceChart from "./CircumferenceChart";
import TextField from "./Forms/TextField";
import NumberField from "./Forms/NumberField";
import FormButton from "./Forms/FormButton";

type Draft = Record<CircumferenceKey, number | "">;

const emptyDraft = (): Draft => ({
  chest: "",
  waist: "",
  arms: "",
  shoulder: "",
  legs: "",
  calves: "",
});

function draftFromEntry(entry: CircumferenceEntry): Draft {
  const draft = emptyDraft();
  for (const field of CIRCUMFERENCE_FIELDS) {
    draft[field.key] = measurementNumber(entry[field.key]) ?? "";
  }
  return draft;
}

function toPayload(values: Draft, date: string) {
  const payload: Record<string, number | string | null> = { date };
  for (const field of CIRCUMFERENCE_FIELDS) {
    payload[field.key] = values[field.key] === "" ? null : values[field.key];
  }
  return payload;
}

const hasValue = (values: Draft) => CIRCUMFERENCE_FIELDS.some((field) => values[field.key] !== "");

function CircumferenceFields({
  values,
  onChange,
}: {
  values: Draft;
  onChange: (values: Draft) => void;
}) {
  return (
    <>
      {CIRCUMFERENCE_FIELDS.map((field) => (
        <NumberField
          key={field.key}
          label={`${field.label} (cm)`}
          value={values[field.key]}
          inputMode="decimal"
          step="0.1"
          min={0}
          onChange={(event) =>
            onChange({
              ...values,
              [field.key]: event.target.value === "" ? "" : Number(event.target.value),
            })
          }
        />
      ))}
    </>
  );
}

function MeasurementEntryEditor({
  entry,
  onClose,
}: {
  entry: CircumferenceEntry;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<Draft>(() => draftFromEntry(entry));
  const [date, setDate] = useState(entry.date);

  const updateMutation = useMutation({
    mutationFn: async () =>
      (await api.put(`/measurements/${entry.id}`, toPayload(values, date))).data as CircumferenceEntry,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["measurements"] });
      onClose();
    },
  });

  return (
    <form
      className="mt-2 space-y-4 rounded border border-zinc-800 bg-zinc-900 p-3"
      onSubmit={(event) => {
        event.preventDefault();
        updateMutation.mutate();
      }}
    >
      <CircumferenceFields values={values} onChange={setValues} />
      <TextField
        label="Date"
        type="date"
        max={todayIsoDate()}
        value={date}
        onChange={(event) => setDate(event.target.value)}
        required
      />
      <div className="flex flex-wrap items-center gap-3">
        <FormButton
          type="submit"
          className="!w-auto"
          loading={updateMutation.isPending}
          disabled={!hasValue(values) || !isOnOrBeforeToday(date)}
        >
          Update
        </FormButton>
        <button
          type="button"
          className="text-sm text-zinc-400 hover:text-zinc-200"
          onClick={onClose}
        >
          Cancel
        </button>
      </div>
      {updateMutation.isError ? (
        <p className="text-sm text-red-300">{getApiErrorMessage(updateMutation.error)}</p>
      ) : null}
    </form>
  );
}

export default function MeasurementsSection({
  title = "Circumference",
  showEntries = true,
}: {
  title?: string;
  showEntries?: boolean;
}) {
  const queryClient = useQueryClient();
  const measurementsQuery = useQuery({
    queryKey: ["measurements"],
    queryFn: async () => (await api.get("/measurements")).data as CircumferenceEntry[],
  });

  const [values, setValues] = useState<Draft>(emptyDraft);
  const [date, setDate] = useState(todayIsoDate);
  const [editingId, setEditingId] = useState<number | null>(null);

  const addMutation = useMutation({
    mutationFn: async () =>
      (await api.post("/measurements", toPayload(values, date))).data as CircumferenceEntry,
    onSuccess: () => {
      setValues(emptyDraft());
      setDate(todayIsoDate());
      queryClient.invalidateQueries({ queryKey: ["measurements"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await api.delete(`/measurements/${id}`);
    },
    onSuccess: (_data, id) => {
      if (editingId === id) setEditingId(null);
      queryClient.invalidateQueries({ queryKey: ["measurements"] });
    },
  });

  const entries = [...(measurementsQuery.data ?? [])].reverse();

  return (
    <div>
      <h2 className="mb-4 text-lg font-medium">{title}</h2>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <h3 className="mb-4 text-base font-medium">Add entry</h3>
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              addMutation.mutate();
            }}
          >
            <CircumferenceFields values={values} onChange={setValues} />
            <TextField
              label="Date"
              type="date"
              max={todayIsoDate()}
              value={date}
              onChange={(event) => setDate(event.target.value)}
              required
            />
            <FormButton
              type="submit"
              loading={addMutation.isPending}
              disabled={!hasValue(values) || !isOnOrBeforeToday(date)}
            >
              Add
            </FormButton>
          </form>
          <p className="mt-3 text-xs text-zinc-400">Leave a measurement blank if you did not take it.</p>

          {addMutation.isError ? (
            <p className="mt-3 text-sm text-red-300">{getApiErrorMessage(addMutation.error)}</p>
          ) : null}
        </div>

        <div className="rounded border border-zinc-800 bg-zinc-900 p-4">
          <h3 className="mb-4 text-base font-medium">Chart</h3>
          {measurementsQuery.isLoading ? (
            <p className="text-sm text-zinc-300">Loading...</p>
          ) : measurementsQuery.error ? (
            <p className="text-sm text-red-300">{getApiErrorMessage(measurementsQuery.error)}</p>
          ) : (
            <CircumferenceChart entries={measurementsQuery.data ?? []} />
          )}
        </div>
      </div>

      {showEntries ? (
        <div className="mt-6 rounded border border-zinc-800 bg-zinc-900 p-4">
          <h3 className="mb-4 text-base font-medium">Entries</h3>
          {measurementsQuery.isLoading ? (
            <p className="text-sm text-zinc-300">Loading...</p>
          ) : entries.length ? (
            <div className="space-y-2">
              {entries.map((entry) => {
                const editing = editingId === entry.id;
                return (
                  <div
                    key={entry.id}
                    className="rounded border border-zinc-800 bg-zinc-950 px-3 py-2"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm text-zinc-200">{entry.date}</p>
                        <p className="text-sm text-zinc-300">{formatCircumference(entry)}</p>
                      </div>
                      <div className="flex shrink-0 gap-3">
                        <button
                          type="button"
                          className="text-sm text-zinc-300 hover:text-white"
                          onClick={() => setEditingId(editing ? null : entry.id)}
                        >
                          {editing ? "Close" : "Edit"}
                        </button>
                        <button
                          type="button"
                          className="text-sm text-red-300 hover:text-red-200"
                          disabled={deleteMutation.isPending}
                          onClick={() => {
                            if (!window.confirm("Delete this circumference entry?")) return;
                            deleteMutation.mutate(entry.id);
                          }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                    {editing ? (
                      <MeasurementEntryEditor
                        key={entry.id}
                        entry={entry}
                        onClose={() => setEditingId(null)}
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-zinc-300">No entries yet.</p>
          )}
          {deleteMutation.isError ? (
            <p className="mt-3 text-sm text-red-300">{getApiErrorMessage(deleteMutation.error)}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
