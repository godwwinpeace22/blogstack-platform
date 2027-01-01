import * as React from "react";
import { Button, Input, Label } from "@blogstack/ui";

/** Formats a time for datetime-local, which always uses the reader's zone. */
function localValue(seconds: number) {
  const date = new Date(seconds * 1000);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
function tomorrowMorning() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return Math.floor(date.getTime() / 1000);
}
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function ScheduleControl({
  scheduledAt,
  disabled,
  onSchedule,
  onCancel,
}: {
  scheduledAt: number | null;
  disabled: boolean;
  onSchedule: (at: number) => void;
  onCancel: () => void;
}) {
  const [open, setOpen] = React.useState(false);
  const [value, setValue] = React.useState("");
  const at = Math.floor(new Date(value).getTime() / 1000);
  const valid = Number.isFinite(at) && at > Date.now() / 1000 + 30;
  return (
    <div className="relative flex flex-wrap items-center gap-2">
      {scheduledAt ? (
        <>
          <span className="text-sm">
            Publishes{" "}
            {new Date(scheduledAt * 1000).toLocaleString([], {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </span>
          <Button variant="outline" disabled={disabled} onClick={onCancel}>
            Cancel schedule
          </Button>
        </>
      ) : null}
      <Button
        variant="outline"
        disabled={disabled}
        aria-expanded={open}
        onClick={() => {
          setValue(localValue(scheduledAt ?? tomorrowMorning()));
          setOpen(!open);
        }}
      >
        {scheduledAt ? "Change time" : "Schedule"}
      </Button>
      {open ? (
        <form
          className="absolute right-0 top-full z-20 mt-2 w-72 space-y-3 rounded-xl border bg-card p-4 shadow-lg"
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
          onSubmit={(event) => {
            event.preventDefault();
            if (!valid) return;
            setOpen(false);
            onSchedule(at);
          }}
        >
          <div>
            <Label htmlFor="schedule-time">Publish at</Label>
            <Input
              id="schedule-time"
              type="datetime-local"
              className="mt-1"
              autoFocus
              required
              min={localValue(Date.now() / 1000 + 60)}
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Your time zone: {zone}. Edits you save before then are included.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
            >
              Close
            </Button>
            <Button type="submit" disabled={!valid}>
              Schedule
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
