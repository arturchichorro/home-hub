import { logOnlyWorkoutExercise } from "@home-hub/shared/training";
import { starterWorkouts } from "@home-hub/shared/workout-seed";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogExerciseEditor } from "./exercise-catalog";
import { TrainingHistoryPage } from "./training-history";
import { TrainingSessionPage } from "./training-session";
import { WorkoutDetail } from "./workout-detail";
import { WorkoutExercises } from "./workout-fields";
import { WorkoutHistoryEntry } from "./workout-history-entry";
import { type WorkoutLog, WorkoutLogActions } from "./workout-log";
import { WorkoutLogEditor } from "./workout-log-editor";
import { openWorkoutLog, type WorkoutLogForm } from "./workout-log-form";
import { WorkoutsLibrary } from "./workouts-library";

const { useQuery, enabled, header, mutate } = vi.hoisted(() => ({
  useQuery: vi.fn(),
  enabled: vi.fn(),
  header: vi.fn(),
  mutate: vi.fn(),
}));

vi.mock("@rocicorp/zero/react", () => ({
  useZero: () => ({ mutate }),

  useQuery,
}));

vi.mock("../zero/use-zero-mutation-enabled", () => ({
  useZeroMutationEnabled: enabled,
}));

vi.mock("../app-header-right-component", () => ({
  useAppHeaderRightComponent: header,
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),

  useBlocker: () => ({ status: "idle", reset: vi.fn(), proceed: vi.fn() }),

  Link: ({
    children,
    params,
  }: {
    children: ReactNode;
    params: { workoutId: string };
  }) => createElement("a", { href: `/workouts/${params.workoutId}` }, children),
}));

const householdId = crypto.randomUUID();

const workoutId = crypto.randomUUID();

const starter = starterWorkouts[0];

if (!starter) {
  throw new Error("seed");
}

const workout = {
  id: workoutId,
  householdId,
  ...starter,

  exercises: starter.exercises.map((e) => ({
    id: e.id,
    exerciseId: e.id,
    sets: e.sets,
    target: e.target,
    exercise: { ...e },
  })),
};

beforeEach(() => {
  vi.clearAllMocks();
  useQuery.mockReset();
  useQuery.mockReturnValue([[], { type: "complete" }]);
  enabled.mockReturnValue(true);
  mutate.mockReturnValue({
    client: Promise.resolve({ type: "success" }),
    server: Promise.resolve({ type: "success" }),
  });
});

it("opens an empty free-form logger with guarded name/note fields without creating a workout or performance", () => {
  const html = renderToStaticMarkup(
    <TrainingSessionPage householdId={householdId} />,
  );
  expect(html).toContain('aria-label="Session name"');
  expect(html).toContain('aria-label="Session note"');
  expect(html).toContain("Add exercise");
  expect(html).not.toContain("Log workout");
  expect(mutate).not.toHaveBeenCalled();
});

it("keeps free-form set inputs and removal while hiding non-existent workout prescriptions and role controls", () => {
  const exercise = logOnlyWorkoutExercise({
    id: crypto.randomUUID(),
    name: "Free squat",
    unit: "reps",
    load: "bodyweight",
    unilateral: false,
  });
  const form = openWorkoutLog({
    title: "Free training",
    exercises: [exercise],
  });
  const logging = {
    ...loggingFixture(form),
    freeForm: true,
    onRemoveExercise: vi.fn(),
  };
  const html = renderToStaticMarkup(
    <WorkoutExercises
      householdId={householdId}
      title="Free training"
      current={[exercise]}
      disabled={false}
      onSave={async () => false}
      onStartLogging={async () => {}}
      onCloseLogging={() => {}}
      logging={logging}
    />,
  );
  expect(html).toContain("reps for Free squat, set 1");
  expect(html).toContain('aria-label="Actions for Free squat"');
  expect(html).not.toContain("Sets for Free squat");
  expect(html).not.toContain("Role for Free squat");
  expect(html).not.toContain("Target for Free squat");
  expect(html).not.toContain("Measure for Free squat");
});

it("renders expanded mixed history with private notes and empty logs, without redundant origin badges", () => {
  const common = {
    householdId,
    userId: crypto.randomUUID(),
    completedOn: "2026-11-08",
    completedAt: 100,
    createdAt: 100,
  };
  const free = {
    ...common,
    id: crypto.randomUUID(),
    name: "Private mix",
    note: "Do not preview this note",
    deletedAt: null,
    workoutId: null,
    exercises: [],
  };
  const normal = {
    ...common,
    id: crypto.randomUUID(),
    workoutId,
    note: "Original private note",
    name: "Original lift",
    exercises: [],
  };
  useQuery.mockImplementation((request) => [
    request?.query?.queryName === "training.history" ? [free, normal] : [],
    { type: "complete" },
  ]);
  const html = renderToStaticMarkup(
    <TrainingHistoryPage householdId={householdId} />,
  );
  expect(html).toContain("Private mix");
  expect(html).toContain("Original lift");
  expect(html).not.toContain(" · Workout");
  expect(html).toContain("2026-11-08");
  expect(html).toContain("Do not preview this note");
  expect(html).toContain("Original private note");
  expect(html).toContain("No sets logged.");
});

function loggingFixture(form: WorkoutLogForm) {
  const editor = new WorkoutLogEditor(form, {
    householdId,
    workoutId,
    timeZone: "UTC",

    enabled: () => true,

    save: async () => true,

    remove: async () => true,
  });

  return {
    form,
    state: editor.getSnapshot(),
    previous: new Map(),
    onChange: editor.change,

    onFlush: () => {},

    onAddExercise: editor.addExercise,
    onAddSet: editor.addSet,

    onRemoveSet: () => {},
  };
}

describe("simple workouts", () => {
  it("renders the shared catalog editor without a fake sortable context on detail pages", () => {
    const exercise = {
      id: crypto.randomUUID(),
      name: "My stored exercise",
      unit: "reps" as const,
      load: "single" as const,
      unilateral: false,
    };
    const html = renderToStaticMarkup(
      <CatalogExerciseEditor
        householdId={householdId}
        initial={exercise}
        current={exercise}
        enabled
        showDetails={false}
        save={async (value) => ({ exercise: value })}
        onDelete={() => {}}
      />,
    );
    expect(html).toContain('value="My stored exercise"');
    expect(html).toContain('aria-label="Actions for My stored exercise"');
    expect(html).not.toContain("Reorder");
    expect(html).toContain('aria-label="Settings for My stored exercise"');
    expect(html).toContain('aria-label="Catalog name');
    expect(mutate).not.toHaveBeenCalled();
  });

  it("keeps every stored workout instruction rather than treating it as UI guidance", () => {
    useQuery.mockReturnValueOnce([workout, { type: "complete" }]);
    const html = renderToStaticMarkup(
      <WorkoutDetail householdId={householdId} workoutId={workoutId} />,
    );
    const encodedNotes = renderToStaticMarkup(
      <textarea defaultValue={workout.notes} />,
    ).replace(/^<textarea>|<\/textarea>$/g, "");
    expect(html).toContain(encodedNotes);
    expect(html).toContain('aria-label="Workout note"');
    expect(mutate).not.toHaveBeenCalled();
  });

  it("renders frozen prescriptions as text while logging rather than disabled settings controls", () => {
    const form = openWorkoutLog(starter);
    const html = renderToStaticMarkup(
      <WorkoutExercises
        householdId={householdId}
        current={form.snapshot.exercises}
        disabled={false}
        onSave={async () => true}
        onStartLogging={async () => {}}
        onCloseLogging={() => {}}
        logging={loggingFixture(form)}
      />,
    );
    expect(html).toContain("8–12");
    expect(html).not.toContain('aria-label="Sets for');
    expect(html).not.toContain('aria-label="Target for');
    expect(html).not.toContain('aria-label="Role for');
    expect(html).not.toContain('aria-label="Settings for');
    expect(html).toContain('aria-label="Weight in kg for');
  });

  it("shows the shared exercise catalog below the workouts", () => {
    useQuery
      .mockReturnValueOnce([[workout], { type: "complete" }])
      .mockReturnValueOnce([
        [
          {
            id: crypto.randomUUID(),
            householdId,
            name: "Push-up",
            normalizedName: "push-up",
            unit: "reps",
            load: "bodyweight",
            unilateral: false,
          },
        ],
        { type: "complete" },
      ]);

    const html = renderToStaticMarkup(
      <WorkoutsLibrary householdId={householdId} />,
    );
    expect(html).toContain('aria-label="Exercise catalog"');
    expect(html).toContain("Push-up");
    expect(html.indexOf("Exercise catalog")).toBeGreaterThan(
      html.indexOf(`/workouts/${workoutId}`),
    );
    expect(html).toContain('aria-label="Search exercises"');
    const grip = html.match(
      /<button[^>]*aria-label="Reorder Push-up"[^>]*>/,
    )?.[0];
    expect(grip).toBeDefined();
    expect(grip).not.toContain(' disabled=""');
    expect(html).not.toContain("Done reordering");
    expect(html).not.toMatch(/>Reorder<\/button>/);
    expect(mutate).not.toHaveBeenCalled();
  });

  it("offers the cooking-log-style message action for a saved entry without a note", () => {
    const entry: WorkoutLog = {
      id: crypto.randomUUID(),
      householdId,
      workoutId,
      userId: crypto.randomUUID(),
      snapshot: { title: starter.title, exercises: starter.exercises },
      createdAt: 1,
      completedAt: 2,
      completedOn: "2026-10-25",
      note: "",
      sets: [],
    };
    const html = renderToStaticMarkup(
      <WorkoutHistoryEntry
        entry={entry}
        householdId={householdId}
        disabled={false}
        selected={false}
        onSelect={() => {}}
      />,
    );
    expect(html).toContain(
      'aria-label="Add note to workout log from 2026-10-25"',
    );
    expect(html).toContain("lucide-message-square");
    expect(html).not.toContain("<textarea");
    expect(mutate).not.toHaveBeenCalled();
  });
  it("shows an existing private note inline, like a cooking-log comment", () => {
    const entry: WorkoutLog = {
      id: crypto.randomUUID(),
      householdId,
      workoutId,
      userId: crypto.randomUUID(),
      snapshot: { title: starter.title, exercises: starter.exercises },
      createdAt: 1,
      completedAt: 2,
      completedOn: "2026-10-25",
      note: "Wrist felt good",
      sets: [],
    };
    const html = renderToStaticMarkup(
      <WorkoutHistoryEntry
        entry={entry}
        householdId={householdId}
        disabled={false}
        selected={false}
        onSelect={() => {}}
      />,
    );
    expect(html).not.toContain("aria-expanded");
    expect(html).not.toContain("<textarea");
    expect(html).toContain("2026-10-25:");
    expect(html).toContain('value="Wrist felt good"');
    expect(html).not.toContain("Add note to workout log");
    expect(html).toContain('aria-label="Log note"');
    expect(mutate).not.toHaveBeenCalled();
  });

  it("offers Done without implying a manual save", () => {
    const html = renderToStaticMarkup(<WorkoutLogActions onClose={() => {}} />);
    expect(html.match(/<button[^>]*>/g)).toHaveLength(1);
    expect(html).toContain(">Done</span>");
    expect(html).not.toContain("lucide-x");
    expect(html).not.toContain("Save log");
    expect(html).not.toContain("lucide-check");
  });

  it("lists standalone linked workouts, without plans or instruction text", () => {
    useQuery.mockReturnValueOnce([[workout], { type: "complete" }]);

    const html = renderToStaticMarkup(
      <WorkoutsLibrary householdId={householdId} />,
    );
    expect(html).toContain(`/workouts/${workoutId}`);
    expect(html).toContain("Workout A");
    expect(html).not.toContain("Shared plans");
    expect(html).not.toContain("Monday–Sunday");
    expect(html).not.toContain("six-week cycle");
    expect(html).toContain('aria-label="Add workout"');
  });
  it("does not offer a completion shortcut while just browsing a workout", () => {
    useQuery
      .mockReturnValueOnce([workout, { type: "complete" }])
      .mockReturnValueOnce([[], { type: "complete" }]);

    const html = renderToStaticMarkup(
      <WorkoutDetail householdId={householdId} workoutId={workoutId} />,
    );
    expect(html).toContain('aria-label="Workout note"');
    expect(html.indexOf('aria-label="Workout note"')).toBeGreaterThan(
      html.lastIndexOf("Workout cue for Dead bug"),
    );
    expect(html).not.toContain("Logging options");
    expect(html).not.toContain('aria-label="Save exercises"');
    expect(html).not.toContain("Unsaved exercises");
    expect(html).not.toMatch(/<summary[^>]*>Notes<\/summary>/);
    expect(html).not.toContain("Program instructions");
    expect(html).not.toContain("Smallest available increase");
    expect(html).not.toContain("Shared plan");
    expect(header.mock.calls.at(-1)?.[0]).toBeNull();
    expect(html).not.toContain("Done</span>");
    expect(html).toContain("Log workout");
    expect(html).toMatch(/<h2[^>]*>Exercises<\/h2>/);

    const heading = html.slice(
      html.indexOf("data-workout-heading"),
      html.indexOf("<fieldset"),
    );
    expect(heading).toContain('aria-label="Workout name"');
    expect(heading).toContain("Log workout");
    expect(heading).toMatch(/lucide-plus[\s\S]*Add exercise/);
    expect(mutate).not.toHaveBeenCalled();
  });
  it("shows direct prescription controls and one actions menu", () => {
    useQuery
      .mockReturnValueOnce([workout, { type: "complete" }])
      .mockReturnValueOnce([[], { type: "complete" }]);

    const html = renderToStaticMarkup(
      <WorkoutDetail householdId={householdId} workoutId={workoutId} />,
    );
    expect(html).toContain('role="combobox"');
    expect(html).not.toContain('aria-label="Measure for Goblet squat"');
    expect(html).not.toContain('aria-label="Role for Goblet squat"');
    expect(html).toContain('aria-label="Sets for Goblet squat"');
    expect(html).toContain('aria-label="Target for Goblet squat"');
    expect(html).toContain('aria-label="Workout cue for Goblet squat"');
    expect(html).not.toContain('aria-label="Settings for Goblet squat"');
    expect(html).toContain('aria-label="Actions for Goblet squat"');
    expect(html).toContain(">Goblet squat</a>");
    expect(html).toContain('aria-haspopup="menu"');
    expect(html).not.toContain("<select");
  });
  it("has no draft or resume state", () => {
    useQuery
      .mockReturnValueOnce([workout, { type: "complete" }])
      .mockReturnValueOnce([[], { type: "complete" }]);

    const html = renderToStaticMarkup(
      <WorkoutDetail householdId={householdId} workoutId={workoutId} />,
    );
    expect(html).not.toContain("Draft");
    expect(html).not.toContain("Resume");
    expect(html).not.toContain("In progress");
  });
  it("disables starting a log while disconnected", () => {
    enabled.mockReturnValue(false);
    useQuery
      .mockReturnValueOnce([workout, { type: "complete" }])
      .mockReturnValueOnce([[], { type: "complete" }]);

    const html = renderToStaticMarkup(
      <WorkoutDetail householdId={householdId} workoutId={workoutId} />,
    );
    const start = [...html.matchAll(/<button[^>]*>[\s\S]*?<\/button>/g)]
      .map((m) => m[0])
      .find((button) => button.includes("Log workout"));
    expect(start).toContain('disabled=""');
    expect(header.mock.calls.at(-1)?.[0]).toBeNull();
  });
  it("renders autosaving rows without manual save buttons and requires both sides", () => {
    const html = renderToStaticMarkup(
      <WorkoutExercises
        householdId={householdId}
        current={starter.exercises}
        disabled={false}
        onSave={async () => true}
        onStartLogging={async () => {}}
        onCloseLogging={() => {}}
        logging={loggingFixture(openWorkoutLog(starter))}
      />,
    );
    expect(html.match(/aria-label="Log [^"]+, set [0-9]+"/g)).toHaveLength(12);
    expect(html).not.toContain("<form");
    expect(html).not.toMatch(/aria-label="Save [^"]+, set /);
    expect(html).not.toContain("Rest timer");
    expect(html).not.toContain("Reps in reserve");
    expect(html).toContain("Add exercise");
    expect(html.match(/>Done<\/span>/g)).toHaveLength(2);
    expect(html).not.toContain('aria-label="Save log"');
    expect(html).not.toContain("bg-primary text-on-primary");
    expect(html).toContain(
      'aria-label="Left reps for Bench-supported one-arm row, set 1"',
    );
    expect(html).toContain(
      'aria-label="Right reps for Bench-supported one-arm row, set 1"',
    );
    expect(html).not.toContain("Blank uses the left-side value");
    expect(html).not.toContain("reps left");
    expect(mutate).not.toHaveBeenCalled();
  });
  it("keeps the frozen prescription and measure in one text span while logging", () => {
    const base = starter.exercises[0];

    if (!base) {
      throw new Error("Missing fixture exercise");
    }

    const movement = {
      ...base,
      sets: 2,
      target: "8–12",
      unit: "reps" as const,
    };
    const html = renderToStaticMarkup(
      <WorkoutExercises
        householdId={householdId}
        current={[movement]}
        disabled={false}
        onSave={async () => true}
        onStartLogging={async () => {}}
        onCloseLogging={() => {}}
        logging={loggingFixture(
          openWorkoutLog({ title: "Workout", exercises: [movement] }),
        )}
      />,
    );
    expect(html).toContain("2 sets × 8–12 reps</p>");
    expect(html).not.toContain("<span>reps</span>");
  });

  it("opens historical row corrections without a manual save action", () => {
    const log: WorkoutLog = {
      id: crypto.randomUUID(),
      householdId,
      userId: crypto.randomUUID(),
      workoutId,
      snapshot: { title: starter.title, exercises: starter.exercises },
      createdAt: Date.now(),
      completedAt: Date.now(),
      completedOn: "2026-10-25",
      sets: [],
      note: "",
    };
    const form = openWorkoutLog(starter, log);
    const html = renderToStaticMarkup(
      <WorkoutExercises
        householdId={householdId}
        current={starter.exercises}
        disabled={false}
        onSave={async () => true}
        onStartLogging={async () => {}}
        onCloseLogging={() => {}}
        logging={loggingFixture(form)}
      />,
    );
    expect(form.id).toBe(log.id);
    expect(html).not.toContain('aria-label="Save log"');
    expect(html).toContain("2026-10-25");
    expect(mutate).not.toHaveBeenCalled();
  });
  it("shows logged sets by exercise and preserves note-only history", () => {
    const exercise = starter.exercises[1];

    if (!exercise) {
      throw new Error("seed");
    }

    const entry = {
      id: "history",
      householdId,
      userId: crypto.randomUUID(),
      workoutId,
      name: starter.title,
      note: "",
      completedOn: "2026-10-25",
      completedAt: 1,
      createdAt: Date.now(),
      deletedAt: null,
      exercises: [
        {
          id: "occurrence",
          sessionId: "history",
          householdId,
          userId: crypto.randomUUID(),
          exerciseId: exercise.catalogExerciseId ?? exercise.id,
          templateExerciseId: exercise.id,
          name: exercise.name,
          role: exercise.role ?? "workout",
          position: 0,
          unit: exercise.unit,
          load: exercise.load,
          unilateral: exercise.unilateral,
          plannedSets: exercise.sets,
          target: exercise.target,
          performedOn: "2026-10-25",
          performedAt: 1,
          deletedAt: null,
          sets: [1, 2].map((round) => ({
            sessionExerciseId: "occurrence",
            round,
            weightKg: 8,
            amount: 10,
            rightAmount: null,
            unit: exercise.unit,
            load: exercise.load,
            unilateral: exercise.unilateral,
          })),
        },
      ],
    };
    useQuery
      .mockReturnValueOnce([workout, { type: "complete" }])
      .mockReturnValueOnce([
        [entry, { ...entry, id: "note-only", note: "Rest day", exercises: [] }],
        { type: "complete" },
      ]);

    const html = renderToStaticMarkup(
      <WorkoutDetail householdId={householdId} workoutId={workoutId} />,
    );
    expect(html).toContain("2 × 10 reps · 8 kg/hand");
    expect(html).not.toContain("1 exercise · 2 sets");
    expect(html).toContain("No sets logged.");
    expect(html).toContain('value="Rest day"');

    const historyRows = [
      ...html.matchAll(
        /<button[^>]*aria-pressed="[^"]*"[^>]*>[\s\S]*?<\/button>/g,
      ),
    ].map((match) => match[0]);
    expect(historyRows).toHaveLength(2);

    for (const row of historyRows) {
      expect(row).not.toContain("hover:text-primary");
      expect(row).not.toContain("aria-pressed:text-primary");
      expect(row).not.toContain("Done");
      expect(row).toContain("lucide-check");
    }
  });
  it("shows the starter option only for an empty library", () => {
    useQuery.mockReturnValue([[], { type: "complete" }]);

    const html = renderToStaticMarkup(
      <WorkoutsLibrary householdId={householdId} />,
    );
    expect(html).toContain("Add A/B/C workouts");
  });
  it("reports query failures", () => {
    useQuery
      .mockReturnValueOnce([undefined, { type: "error" }])
      .mockReturnValueOnce([[], { type: "complete" }]);
    expect(
      renderToStaticMarkup(
        <WorkoutDetail householdId={householdId} workoutId={workoutId} />,
      ),
    ).toContain("Unable to load workout.");
  });
});
