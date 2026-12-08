import { useEffect, useState, type ReactNode } from "react";
import { Input } from "@/client/components/ui/input";
import { Label } from "@/client/components/ui/label";
import { Slider } from "@/client/components/ui/slider";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/client/components/ui/toggle-group";

const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));

/**
 * A number with a slider and a field for the exact value. Dragging previews
 * and is recorded once on release; a typed value is recorded as it changes.
 */
export function NumberSlider({
  label,
  testId,
  value,
  min,
  max,
  step = 1,
  unit,
  onPreview,
  onChange,
  onCommit,
}: {
  label: string;
  testId: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onPreview: (value: number) => void;
  onChange: (value: number) => void;
  onCommit: () => void;
}) {
  const [draft, setDraft] = useState(String(value));
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [value, editing]);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <Label
          htmlFor={testId}
          className="text-xs font-normal text-muted-foreground"
        >
          {label}
        </Label>
        <div className="flex items-center gap-1">
          <Input
            id={testId}
            data-testid={testId}
            type="number"
            min={min}
            max={max}
            step={step}
            value={editing ? draft : String(value)}
            onFocus={() => setEditing(true)}
            onBlur={() => setEditing(false)}
            onChange={(event) => {
              setDraft(event.target.value);
              const n = Number(event.target.value);
              if (
                event.target.value !== "" &&
                Number.isFinite(n) &&
                n >= min &&
                n <= max
              ) {
                onChange(n);
              }
            }}
            className="h-7 w-16 px-2 text-right text-xs"
          />
          {unit ? (
            <span className="w-5 text-xs text-muted-foreground">{unit}</span>
          ) : null}
        </div>
      </div>
      <Slider
        aria-label={label}
        value={[value]}
        min={min}
        max={max}
        step={step}
        onValueChange={(next) => {
          const n = Array.isArray(next) ? next[0] : next;
          if (typeof n === "number") onPreview(clamp(n, min, max));
        }}
        onValueCommitted={onCommit}
      />
    </div>
  );
}

/** One choice of a few, each a pressed-or-not button with its own test id. */
export function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: ReactNode; testId: string; title?: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <ToggleGroup
        aria-label={label}
        variant="outline"
        size="sm"
        spacing={0}
        value={[value]}
        onValueChange={(next) => {
          const picked = options.find((option) => option.value === next[0]);
          if (picked) onChange(picked.value);
        }}
        className="flex w-full flex-wrap"
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            data-testid={option.testId}
            title={option.title}
            className="flex-1 px-2 text-xs"
          >
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}

/** A colour well with its label. */
export function ColorField({
  label,
  testId,
  value,
  onChange,
}: {
  label: string;
  testId: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Label
        htmlFor={testId}
        className="text-xs font-normal text-muted-foreground"
      >
        {label}
      </Label>
      <Input
        id={testId}
        data-testid={testId}
        type="color"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-8 w-14 cursor-pointer p-1"
      />
    </div>
  );
}

/** A titled group of controls in the side panel. */
export function Group({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}
