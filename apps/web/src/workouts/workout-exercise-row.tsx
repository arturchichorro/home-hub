import {
  type WorkoutExercise,
  workoutExerciseNoteMaxLength,
  workoutExerciseRoleLabel,
  workoutExerciseRoleOptions,
  workoutExerciseRoleSchema,
} from "@home-hub/shared/workouts";
import {
  Input,
  MenuSeparator,
  SelectItem,
  SelectPopup,
  SelectRoot,
  SelectTrigger,
  Textarea,
} from "@home-hub/ui-web";
import { useId, useRef, useState } from "react";
import { ExerciseDetailLink } from "./exercise-detail-link";
import { ExerciseMedia } from "./exercise-media";
import { ExerciseRow, ExerciseRowActions } from "./exercise-row";
import { ExerciseSettingsItems } from "./exercise-settings";
import {
  LoggedExerciseRemove,
  WorkoutExerciseSets,
  type WorkoutLogging,
} from "./workout-log";

export function WorkoutExerciseRow({
  householdId,
  exercise,
  disabled,
  logging,
  onFlush,
  onDiscard,
  onChange,
  onRemove,
}: {
  householdId: string;
  exercise: WorkoutExercise;
  disabled: boolean;
  logging?: WorkoutLogging | undefined;
  onFlush: () => Promise<boolean>;
  onDiscard: () => void;
  onChange: (patch: Partial<WorkoutExercise>, immediate?: boolean) => void;
  onRemove: () => Promise<boolean>;
}) {
  const [renaming, setRenaming] = useState(false);
  const row = useRef<HTMLDivElement>(null);
  const roleId = useId();
  const focusActions = () => {
    requestAnimationFrame(() =>
      row.current
        ?.querySelector<HTMLButtonElement>('button[aria-label^="Actions for"]')
        ?.focus(),
    );
  };
  const title =
    renaming && !logging ? (
      <Input
        appearance="inline"
        aria-label="Shared exercise name"
        className="h-9! w-full font-medium"
        autoFocus
        value={exercise.name}
        maxLength={150}
        required
        disabled={disabled}
        onValueChange={(name) => onChange({ name })}
        onBlur={async () => {
          if (await onFlush()) {
            setRenaming(false);
          }
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onDiscard();
            setRenaming(false);
            focusActions();
          }
          if (event.key === "Enter") {
            event.preventDefault();
            event.stopPropagation();
            void onFlush().then((saved) => {
              if (saved) {
                setRenaming(false);
                focusActions();
              }
            });
          }
        }}
      />
    ) : exercise.catalogExerciseId ? (
      <ExerciseDetailLink
        text
        householdId={householdId}
        exerciseId={exercise.catalogExerciseId}
        name={exercise.name}
      />
    ) : (
      <span className="break-words">{exercise.name}</span>
    );

  return (
    <div ref={row} data-exercise-id={exercise.id}>
      <ExerciseRow
        media={
          exercise.catalogExerciseId ? (
            <ExerciseMedia
              leading
              householdId={householdId}
              exerciseId={exercise.catalogExerciseId}
              name={exercise.name}
              readOnly
              disabled={disabled}
            />
          ) : (
            <div
              aria-hidden="true"
              className="size-12 rounded-lg bg-raised/50"
            />
          )
        }
        heading={title}
        actions={
          logging ? (
            <LoggedExerciseRemove
              exercise={exercise}
              logging={logging}
              disabled={disabled}
            />
          ) : (
            <ExerciseRowActions
              name={exercise.name}
              disabled={disabled}
              onEdit={() => setRenaming(true)}
              editLabel="Rename shared exercise"
              items={
                <>
                  <div className="px-3 py-1 text-xs text-muted">
                    Settings apply to all workouts using this exercise
                  </div>
                  <ExerciseSettingsItems
                    exercise={exercise}
                    onChange={(patch) => onChange(patch, true)}
                  />
                  <MenuSeparator />
                </>
              }
              onRemove={onRemove}
              removeLabel="Remove"
              message={`Remove “${exercise.name}” from this workout?`}
            />
          )
        }
        metadata={
          logging &&
          !logging.freeForm && (
            <p className="break-words whitespace-pre-wrap">
              {exercise.sets} sets
              {exercise.target ? ` × ${exercise.target} ${exercise.unit}` : ""}
              {exercise.role && exercise.role !== "workout"
                ? ` · ${workoutExerciseRoleLabel(exercise.role)}`
                : ""}
            </p>
          )
        }
      >
        {logging ? (
          <>
            {exercise.note?.trim() && (
              <p className="wrap-anywhere whitespace-pre-wrap text-sm text-muted">
                {exercise.note}
              </p>
            )}
            <WorkoutExerciseSets
              exercise={exercise}
              logging={logging}
              disabled={disabled}
            />
          </>
        ) : (
          <div className="grid min-w-0 gap-1">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <label htmlFor={`${roleId}-sets`} className="flex items-center">
                <Input
                  id={`${roleId}-sets`}
                  appearance="inline"
                  aria-label={`Sets for ${exercise.name}`}
                  className="h-8! w-10 flex-none! text-sm"
                  type="number"
                  min="1"
                  max="10"
                  required
                  value={exercise.sets || ""}
                  disabled={disabled}
                  onValueChange={(value) => onChange({ sets: Number(value) })}
                />
                <span>sets</span>
              </label>
              <label
                htmlFor={`${roleId}-target`}
                className="flex min-w-0 items-center"
              >
                <Input
                  id={`${roleId}-target`}
                  appearance="inline"
                  aria-label={`Target for ${exercise.name}`}
                  className="h-8! w-auto min-w-20 max-w-36 field-sizing-content text-sm"
                  placeholder="Target"
                  maxLength={100}
                  value={exercise.target}
                  disabled={disabled}
                  onValueChange={(target) => onChange({ target })}
                />
                <span>{exercise.unit}</span>
              </label>
              <span id={roleId} className="sr-only">
                Role in this workout for {exercise.name}
              </span>
              <SelectRoot
                value={exercise.role ?? "workout"}
                items={workoutExerciseRoleOptions}
                disabled={disabled}
                onValueChange={(value) => {
                  const role = workoutExerciseRoleSchema.safeParse(value);
                  if (role.success) {
                    onChange({ role: role.data }, true);
                  }
                }}
              >
                <SelectTrigger
                  aria-labelledby={roleId}
                  className="h-8! w-auto! gap-1! border-transparent! bg-transparent! px-1! text-xs! hover:bg-raised!"
                />
                <SelectPopup>
                  {workoutExerciseRoleOptions.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectPopup>
              </SelectRoot>
            </div>
            <Textarea
              appearance="inline"
              aria-label={`Workout cue for ${exercise.name}`}
              className="min-h-8! py-1! text-xs text-muted"
              placeholder="Add cue…"
              rows={1}
              maxLength={workoutExerciseNoteMaxLength}
              value={exercise.note ?? ""}
              disabled={disabled}
              onChange={(event) => onChange({ note: event.target.value })}
            />
          </div>
        )}
      </ExerciseRow>
    </div>
  );
}
