import { enabledHouseholdModules } from "@home-hub/shared/module-order";
import { householdModuleCatalog } from "@home-hub/shared/modules";

const householdNavigation = [
  ...householdModuleCatalog,
  { key: "settings", label: "Settings" },
] as const;

export type NavigationKey = (typeof householdNavigation)[number]["key"];

export type HouseholdModuleRoute = `/households/$householdId/${NavigationKey}`;

export function findNavigationItem(key: string | undefined) {
  return householdNavigation.find((item) => item.key === key);
}

export function householdModuleRoute(key: NavigationKey): HouseholdModuleRoute {
  return `/households/$householdId/${key}`;
}

export function getDefaultHouseholdModuleRoute(
  settings: readonly { moduleKey: string; enabled: boolean }[],
  preference: unknown = [],
): HouseholdModuleRoute {
  const first = enabledHouseholdModules(settings, preference)[0] ?? "settings";

  return householdModuleRoute(first);
}
