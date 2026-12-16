"use client";

import { useId, useMemo, useState } from "react";
import { norm } from "@/features/assistant/extract";

export interface ComboOption {
  id: string;
  label: string;
}

interface Props {
  label: string;
  placeholder?: string;
  options: ComboOption[];
  /** Text shown in the input. */
  value: string;
  onValueChange: (text: string, picked?: ComboOption) => void;
  noMatch: string;
  autoFocus?: boolean;
}

/** WAI-ARIA 1.2 combobox with list autocomplete. Free text is allowed: the list only suggests. */
export function Combobox({ label, placeholder, options, value, onValueChange, noMatch, autoFocus }: Props) {
  const uid = useId();
  const listId = `${uid}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const matches = useMemo(() => {
    const q = norm(value);
    const list = q ? options.filter((o) => norm(o.label).includes(q)) : options;
    return list.slice(0, 8);
  }, [value, options]);

  const pick = (o: ComboOption) => {
    onValueChange(o.label, o);
    setOpen(false);
  };

  return (
    <div className="relative">
      <label htmlFor={`${uid}-in`} className="mb-1.5 block text-sm font-semibold text-ink-700">
        {label}
      </label>
      <input
        id={`${uid}-in`}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[active] ? `${uid}-o${active}` : undefined}
        autoComplete="off"
        autoFocus={autoFocus}
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          onValueChange(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, matches.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && open && matches[active]) {
            e.preventDefault();
            pick(matches[active]);
          } else if (e.key === "Escape" && open) {
            e.stopPropagation();
            setOpen(false);
          }
        }}
        className="h-12 w-full rounded-2xl border border-ink-300 bg-white px-4 text-base text-ink-900 placeholder:text-ink-500 focus:border-brand-500"
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-auto rounded-2xl border border-ink-100 bg-white p-1 shadow-e3"
        >
          {matches.length === 0 && value.trim() ? (
            <li role="presentation" className="px-3 py-2 text-sm text-ink-500">{noMatch}</li>
          ) : (
            matches.map((o, i) => (
              <li
                key={o.id}
                id={`${uid}-o${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(o);
                }}
                onMouseEnter={() => setActive(i)}
                className={`cursor-pointer rounded-xl px-3 py-2.5 text-base ${i === active ? "bg-brand-100 text-ink-900" : "text-ink-900"}`}
              >
                {o.label}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
