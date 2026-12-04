import type { WorkoutExercise } from "@home-hub/shared/workouts";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { WorkoutExerciseRow } from "./workout-exercise-row";
import type { WorkoutLogging } from "./workout-log";
import { WorkoutLogEditor } from "./workout-log-editor";
import { openWorkoutLog } from "./workout-log-form";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    params,
    children,
    ...props
  }: {
    to: string;
    params: Record<string, string>;
    children: import("react").ReactNode;
  }) => (
    <a
      {...props}
      href={Object.entries(params).reduce(
        (path, [key, value]) => path.replace(`$${key}`, value),
        to,
      )}
    >
      {children}
    </a>
  ),
}));
const householdId = crypto.randomUUID();
const exercise: WorkoutExercise = {
  id: crypto.randomUUID(),
  catalogExerciseId: crypto.randomUUID(),
  name: "A long exercise name that must wrap rather than clipping the final words",
  unit: "reps",
  load: "per-hand",
  unilateral: true,
  sets: 2,
  target: "8–12 controlled",
  note: "Pause at the bottom.\nDrive up slowly.",
  role: "warmup",
};
const props = {
  householdId,
  exercise,
  disabled: false,
  editing: false,
  mediaBusy: false,
  canDiscard: false,
  onMediaBusyChange: vi.fn(),
  onEdit: vi.fn(),
  onDone: async () => true,
  onDiscard: vi.fn(),
  onChange: vi.fn(),
  onRemove: async () => true,
};

it("uses a wrapped name link, readable prescription and one actions trigger rather than scattered editors", () => {
  const html = renderToStaticMarkup(<WorkoutExerciseRow {...props} />);
  expect(html).toContain(
    `href="/households/${householdId}/workouts/exercises/${exercise.catalogExerciseId}"`,
  );
  expect(html).toContain(exercise.name);
  expect(html).toContain("break-words");
  expect(html).toContain("2 sets × 8–12 controlled reps · Warm-up");
  expect(html).toContain(exercise.note);
  expect(html).not.toContain("<textarea");
  expect(html).toContain(`aria-label="Actions for ${exercise.name}"`);
  expect(html).not.toContain("<input");
  expect(html).not.toContain("lucide-book-open");
  expect(html).not.toContain("Settings for");
  expect(html).not.toContain('role="combobox"');
});
it("reveals original editable values and Done/Discard only in explicit edit mode", () => {
  const html = renderToStaticMarkup(
    <WorkoutExerciseRow {...props} editing canDiscard />,
  );
  expect(html).toContain(`aria-label="Name for ${exercise.name}"`);
  expect(html).toContain(`aria-label="Sets for ${exercise.name}"`);
  expect(html).toContain(`aria-label="Target for ${exercise.name}"`);
  expect(html).toContain(`aria-label="Settings for ${exercise.name}"`);
  expect(html).toMatch(
    /id="([^"]+-role)">Role in this workout<\/[\s\S]*aria-labelledby="\1"/,
  );
  expect(html).toMatch(/role="combobox"[^>]*>[\s\S]*?Warm-up/);
  expect(html).toContain('value="8–12 controlled"');
  expect(html).toContain(`aria-label="Workout note for ${exercise.name}"`);
  expect(html).toContain("Note in this workout");
  expect(html).toContain(exercise.note);
  expect(html).toContain("Done");
  expect(html).toContain("Discard");
  expect(html).not.toContain(">Save<");
});
it("keeps read-only browsing available offline without enabling editing", () => {
  const html = renderToStaticMarkup(<WorkoutExerciseRow {...props} disabled />);
  expect(html).toContain('href="/households/');
  expect(
    html.match(/<button[^>]*aria-label="Actions for[^>]*>/)?.[0],
  ).toContain('disabled=""');
  expect(html).not.toContain("<input");
});
it.each([false, true])(
  "keeps notes read-only while logging (free=%s)",
  (freeForm) => {
    const movement = freeForm ? { ...exercise, note: undefined } : exercise;
    const form = openWorkoutLog({
      title: "Training",
      exercises: [movement],
    });
    const editor = new WorkoutLogEditor<null>(form, {
      householdId,
      workoutId: null,
      timeZone: "UTC",
      enabled: () => true,
      save: async () => true,
      remove: async () => true,
    });
    const logging: WorkoutLogging = {
      form,
      state: editor.getSnapshot(),
      previous: new Map(),
      onChange: vi.fn(),
      onFlush: vi.fn(),
      onAddExercise: vi.fn(),
      onAddSet: vi.fn(),
      onRemoveSet: vi.fn(),
      freeForm,
    };
    const html = renderToStaticMarkup(
      <WorkoutExerciseRow {...props} exercise={movement} logging={logging} />,
    );
    expect(html.includes("Pause at the bottom.")).toBe(!freeForm);
    expect(html).not.toContain("<textarea");
    expect(html).toContain("col-span-2 min-w-0");
    expect(html).toContain("<table");
    expect(html).toContain(`Left reps for ${exercise.name}, set 1`);
    expect(html.includes("8–12 controlled")).toBe(!freeForm);
    expect(html).not.toContain("Settings for");
    expect(html).not.toContain('aria-label="Name for');
    expect(html).not.toContain("Role in this workout");
    expect(html).not.toContain("Actions for");
  },
);
