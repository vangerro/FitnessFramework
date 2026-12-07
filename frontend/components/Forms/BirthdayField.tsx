"use client";

import { useEffect, useRef, useState } from "react";

import { isOnOrBeforeToday, todayIsoDate } from "../../lib/today";

function parts(value: string): { year: string; month: string; day: string } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return { year: "", month: "", day: "" };
  return {
    year: match[1],
    month: String(Number(match[2])),
    day: String(Number(match[3])),
  };
}

function daysInMonth(year: string, month: string): number {
  const monthNumber = Number(month);
  if (!monthNumber) return 31;
  return new Date(Number(year) || 2000, monthNumber, 0).getDate();
}

function clampDay(day: string, year: string, month: string): string {
  if (!day) return "";
  const max = daysInMonth(year, month);
  const number = Number(day);
  if (!number || number < 1) return "";
  return String(Math.min(number, max));
}

const segmentClass =
  "box-border h-10 min-w-0 appearance-none border-0 bg-transparent px-2 text-center text-sm leading-none text-white outline-none placeholder:text-zinc-500";

export default function BirthdayField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const dayRef = useRef<HTMLInputElement>(null);
  const monthRef = useRef<HTMLInputElement>(null);
  const yearRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const thisYear = new Date().getFullYear();
  const years = Array.from({ length: 121 }, (_, index) => String(thisYear - index));

  useEffect(() => {
    const next = parts(value);
    setYear(next.year);
    setMonth(next.month);
    setDay(next.day);
  }, [value]);

  const publish = (nextYear: string, nextMonth: string, nextDay: string) => {
    if (nextYear.length !== 4 || !nextMonth || !nextDay) {
      if (value) onChange("");
      return;
    }
    const iso = `${nextYear}-${nextMonth.padStart(2, "0")}-${nextDay.padStart(2, "0")}`;
    if (!isOnOrBeforeToday(iso)) return;
    if (iso !== value) onChange(iso);
  };

  const applyDay = (raw: string, nextMonth = month, nextYear = year) => {
    let digits = raw.replace(/\D/g, "").slice(0, 2);
    if (!digits) {
      setDay("");
      if (value) onChange("");
      return;
    }
    let done = false;
    if (digits.length === 1 && Number(digits) > 3) {
      digits = String(Number(digits));
      done = true;
    }
    if (digits.length === 2) {
      const max = daysInMonth(nextYear, nextMonth);
      const number = Number(digits);
      digits = number < 1 ? "" : String(Math.min(number, max));
      done = digits !== "";
    }
    setDay(digits);
    if (done) {
      publish(nextYear, nextMonth, digits);
      monthRef.current?.focus();
    }
  };

  const applyMonth = (raw: string, nextDay = day, nextYear = year) => {
    let digits = raw.replace(/\D/g, "").slice(0, 2);
    if (!digits) {
      setMonth("");
      if (value) onChange("");
      return;
    }
    let done = false;
    if (digits.length === 1 && Number(digits) > 1) {
      digits = String(Number(digits));
      done = true;
    }
    if (digits.length === 2) {
      const number = Number(digits);
      digits = number < 1 ? "" : String(Math.min(number, 12));
      done = digits !== "";
    }
    const nextDayClamped = clampDay(nextDay, nextYear, digits);
    setMonth(digits);
    setDay(nextDayClamped);
    if (done) {
      publish(nextYear, digits, nextDayClamped);
      yearRef.current?.focus();
    }
  };

  const applyYear = (raw: string, nextMonth = month, nextDay = day) => {
    const digits = raw.replace(/\D/g, "").slice(0, 4);
    if (!digits) {
      setYear("");
      if (value) onChange("");
      return;
    }
    const yearNumber = Number(digits);
    if (digits.length === 4 && (yearNumber < thisYear - 120 || yearNumber > thisYear)) return;
    const nextDayClamped = clampDay(nextDay, digits, nextMonth);
    setYear(digits);
    setDay(nextDayClamped);
    if (digits.length === 4) publish(digits, nextMonth, nextDayClamped);
  };

  const pickerValue = value || (year.length === 4 ? `${year}-01-01` : "");

  return (
    <fieldset>
      <legend className="mb-1 block text-sm text-zinc-200">Birthday</legend>
      <div className="flex h-10 items-stretch overflow-hidden rounded border border-zinc-700 bg-zinc-950 focus-within:ring-2 focus-within:ring-brand">
        <input
          ref={dayRef}
          aria-label="Birth day"
          inputMode="numeric"
          autoComplete="bday-day"
          placeholder="DD"
          maxLength={2}
          className={`${segmentClass} w-14`}
          value={day}
          onChange={(event) => applyDay(event.target.value)}
        />
        <input
          ref={monthRef}
          aria-label="Birth month"
          inputMode="numeric"
          autoComplete="bday-month"
          placeholder="MM"
          maxLength={2}
          className={`${segmentClass} w-14 border-l border-zinc-700`}
          value={month}
          onChange={(event) => applyMonth(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Backspace" && month === "") dayRef.current?.focus();
          }}
        />
        <div className="relative h-10 min-w-0 flex-1 border-l border-zinc-700">
          <input
            ref={yearRef}
            aria-label="Birth year"
            inputMode="numeric"
            autoComplete="bday-year"
            placeholder="YYYY"
            maxLength={4}
            className={`${segmentClass} w-full pr-7 text-left`}
            value={year}
            onChange={(event) => applyYear(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Backspace" && year === "") monthRef.current?.focus();
            }}
          />
          <select
            aria-label="Choose birth year"
            className="absolute inset-y-0 right-0 z-10 h-10 w-7 cursor-pointer opacity-0"
            style={{ colorScheme: "dark" }}
            value={year}
            onChange={(event) => applyYear(event.target.value)}
          >
            <option value="">Year</option>
            {years.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute inset-y-0 right-2 flex items-center text-xs text-zinc-400">
            ▾
          </span>
        </div>
        <button
          type="button"
          aria-label="Open calendar"
          className="box-border h-10 border-l border-zinc-700 px-3 text-zinc-300 hover:text-white"
          onClick={() => {
            const picker = pickerRef.current;
            if (!picker) return;
            try {
              picker.showPicker();
            } catch {
              picker.focus();
            }
          }}
        >
          <svg viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <rect x="3" y="4" width="14" height="13" rx="1.5" />
            <path d="M3 8h14M7 3v3M13 3v3" />
          </svg>
        </button>
        <input
          ref={pickerRef}
          tabIndex={-1}
          aria-hidden
          type="date"
          max={todayIsoDate()}
          value={pickerValue}
          onChange={(event) => {
            const next = event.target.value;
            if (next && isOnOrBeforeToday(next)) onChange(next);
          }}
          className="sr-only"
        />
      </div>
    </fieldset>
  );
}
