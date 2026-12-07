"use client";

import { InputHTMLAttributes } from "react";

export default function TextField(
  props: InputHTMLAttributes<HTMLInputElement> & {
    label: string;
  }
) {
  const { label, className, type, ...rest } = props;
  const date = type === "date";
  return (
    <label className="block min-w-0 max-w-full">
      <span className="mb-1 block text-sm text-zinc-200">{label}</span>
      <input
        type={type}
        className={[
          "box-border w-full min-w-0 max-w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-base text-white placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-brand",
          date
            ? "appearance-none leading-5 [&::-webkit-calendar-picker-indicator]:ml-0 [&::-webkit-date-and-time-value]:m-0 [&::-webkit-date-and-time-value]:min-h-0 [&::-webkit-date-and-time-value]:text-left [&::-webkit-datetime-edit]:p-0"
            : "",
          className ?? "",
        ].join(" ")}
        {...rest}
      />
    </label>
  );
}

