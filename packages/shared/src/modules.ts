import * as z from "zod";

export const householdModuleCatalog = [
  { key: "lists", label: "Lists", defaultEnabled: true },
  { key: "recipes", label: "Recipes", defaultEnabled: true },
  { key: "habits", label: "Habits", defaultEnabled: false },
  { key: "workouts", label: "Workouts", defaultEnabled: false },
  { key: "documents", label: "Documents", defaultEnabled: false },
  { key: "calendar", label: "Calendar", defaultEnabled: false },
] as const;

export type HouseholdModuleKey = (typeof householdModuleCatalog)[number]["key"];

export const householdModuleKeys = householdModuleCatalog.map(({ key }) => key);

export const householdModuleKeySchema = z.enum(householdModuleKeys);

export const setHouseholdModuleEnabledRequestSchema = z
  .object({
    enabled: z.boolean(),
  })
  .strict();
