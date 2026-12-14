import { CalendarDays, GitCompareArrows, RefreshCw } from "lucide-react";
import { PRESETS, istToday, type DateRangeState, type PresetKey } from "../../../lib/analyticsRange";
import { Button, Field, Select, TextInput, Toggle, cx } from "../../ui";

interface DateRangeFilterProps {
  value: DateRangeState;
  onChange: (next: DateRangeState) => void;
  rangeLabel: string;
  compareLabel: string | null;
  /** Validation message for an incomplete / invalid custom range. */
  error?: string | null;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export function DateRangeFilter({
  value,
  onChange,
  rangeLabel,
  compareLabel,
  error,
  onRefresh,
  refreshing,
}: DateRangeFilterProps) {
  const allTime = value.preset === "all";
  const todayIso = istToday();

  function setPreset(preset: PresetKey) {
    onChange({ ...value, preset });
  }

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-soft p-4 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end flex-wrap">
          <Field label="Date range" htmlFor="analytics-range" className="w-full sm:w-52">
            <Select
              id="analytics-range"
              value={value.preset}
              onChange={(e) => setPreset(e.target.value as PresetKey)}
            >
              {PRESETS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>

          {value.preset === "custom" && (
            <>
              <Field label="From" htmlFor="analytics-from" className="w-full sm:w-44">
                <TextInput
                  id="analytics-from"
                  type="date"
                  max={value.customTo || undefined}
                  value={value.customFrom}
                  invalid={!!error}
                  onChange={(e) => onChange({ ...value, customFrom: e.target.value })}
                />
              </Field>
              <Field label="To" htmlFor="analytics-to" className="w-full sm:w-44">
                <TextInput
                  id="analytics-to"
                  type="date"
                  min={value.customFrom || undefined}
                  max={todayIso}
                  value={value.customTo}
                  invalid={!!error}
                  onChange={(e) => onChange({ ...value, customTo: e.target.value })}
                />
              </Field>
            </>
          )}

          <div
            className={cx(
              "flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2.5 h-[42px]",
              allTime && "opacity-60"
            )}
          >
            <GitCompareArrows size={16} className="text-gray-400 flex-shrink-0" />
            <span className="text-sm text-gray-700 whitespace-nowrap">Compare with previous period</span>
            <Toggle
              on={value.compare && !allTime}
              disabled={allTime}
              label="Compare with the previous equivalent period"
              onChange={(compare) => onChange({ ...value, compare })}
            />
          </div>
        </div>

        {onRefresh && (
          <Button variant="secondary" icon={RefreshCw} onClick={onRefresh} loading={refreshing} className="self-start lg:self-auto">
            Refresh
          </Button>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-1.5 text-gray-700">
          <CalendarDays size={16} className="text-blue-600" />
          <span className="font-medium">{rangeLabel}</span>
        </span>
        {compareLabel && <span className="text-gray-500">compared with {compareLabel}</span>}
        {allTime && <span className="text-gray-400">Comparison is unavailable for all time.</span>}
      </div>
      {error && (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
