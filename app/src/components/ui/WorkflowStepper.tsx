import { cn } from "@/lib/cn";
import { Icon } from "./Icon";
import { usePreferences } from "@/providers/PreferencesProvider";

/** The six workshop stages, in order. Every stage screen shows the same rail
 *  with its own position marked — in the design each screen hardcoded its own
 *  copy of the list, which is how they drift. */
export const WORKSHOP_STAGES = [
  "Check-In",
  "Inspection",
  "Estimate",
  "Repair",
  "Quality Check",
  "Delivery",
] as const;

export type WorkshopStage = (typeof WORKSHOP_STAGES)[number];

/** Horizontal stage rail.
 *
 *  Three states, and they differ in lightness as well as hue so the rail
 *  survives being photocopied, printed, or read by someone who cannot tell
 *  blue from orange: done is a blue disc with a check, the current stage is an
 *  orange disc with its number, later stages are a grey disc with theirs. The
 *  label repeats the distinction in weight and colour, and the connector
 *  behind a completed stage is blue instead of a hairline.
 *
 *  Each stage also carries its position in its accessible name — "Step 4 of 6:
 *  Repair — current" — because a disc that reads as "4" tells a screen-reader
 *  user nothing about how far along the car is. */
export function WorkflowStepper({
  current,
  stages = WORKSHOP_STAGES,
  label = "Job stages",
}: {
  current: WorkshopStage | string;
  stages?: readonly string[];
  /** The rail's accessible name, an English source string. A finance
   *  document's status rail (F1-09 `FinanceForm`) names itself "Status". */
  label?: string;
}) {
  const { t, tPair } = usePreferences();
  const currentIndex = stages.indexOf(current);

  return (
    <nav
      aria-label={t(label)}
      className="w-full rounded-lg border border-border bg-card px-6 py-5"
    >
      {/* An ordered list inside the nav, because the stages have an order and
          a screen reader should say how many there are before the first one. */}
      <ol className="flex list-none flex-wrap items-center gap-2 p-0">
        {stages.map((stage, index) => {
          const isCurrent = index === currentIndex;
          const isDone = index < currentIndex;
          const { primary, secondary } = tPair(stage);
          const position = t("Step {n} of {total}")
            .replace("{n}", String(index + 1))
            .replace("{total}", String(stages.length));
          // Stage-specific keys rather than the shared "done": the Arabic has
          // to agree with "المرحلة", which is feminine, and the generic word in
          // the dictionary is not.
          const state = isDone
            ? t("stage done")
            : isCurrent
              ? t("stage current")
              : t("stage not started");
          return (
            <li
              key={stage}
              className="flex min-h-touch flex-[1_1_140px] items-center gap-2.5 px-1"
              aria-current={isCurrent ? "step" : undefined}
            >
              <span
                role="img"
                aria-label={`${position}: ${primary} — ${state}`}
                className={cn(
                  "flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full",
                  "font-mono text-label",
                  isDone
                    ? "bg-salis-blue text-white"
                    : isCurrent
                      ? "bg-salis-orange text-on-orange"
                      : "bg-chip text-muted",
                )}
              >
                {isDone ? (
                  <Icon name="Check" size={16} strokeWidth={2.5} />
                ) : (
                  index + 1
                )}
              </span>
              <span className="flex min-w-0 flex-col leading-tight">
                <span
                  className={cn(
                    "truncate text-label",
                    isCurrent
                      ? "text-salis-orange-ink"
                      : isDone
                        ? "text-body"
                        : "text-muted",
                  )}
                >
                  {primary}
                </span>
                {secondary ? (
                  <span className="truncate text-caption text-muted">
                    {secondary}
                  </span>
                ) : null}
              </span>
              {index < stages.length - 1 ? (
                <span
                  aria-hidden
                  className={cn(
                    "h-0.5 min-w-4 flex-1 rounded-sm",
                    isDone ? "bg-salis-blue" : "bg-border",
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
