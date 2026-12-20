// The Characters page's address: which screen is showing is read from the query string, and
// moving between screens is a router navigation to another one. There is no separate copy of
// "the current screen" to keep in step with it.

import type { Route } from "next";
import { isSetupFlowId, type SetupFlowId } from "../setup/flows";

export const CHARACTERS_PATH: Route = "/characters/directory";

/**
 * - none: the directory, or the first-time choice when no character is saved.
 * - add: Add Character from outside the page, which a first-time visitor sees as that same
 *   first-time choice.
 * - search: the search screen itself.
 * - import / import-world: Import Character, or a whole world.
 */
export type CharacterAction = "add" | "search" | "import" | "import-world";

export interface CharacterRoute {
  action?: CharacterAction;
  /** A character's profile, or its setup when `flow` is set or it is not saved yet. */
  character?: string;
  flow?: SetupFlowId;
  /** Open the flow's first step on this substep. */
  substep?: number;
  /** Show that substep as the step's only one (a profile bookmark's edit pencil). */
  only?: boolean;
}

const ACTIONS: readonly string[] = ["add", "search", "import", "import-world"];

function isAction(value: string | null): value is CharacterAction {
  return value !== null && ACTIONS.includes(value);
}

export function parseCharacterRoute(params: URLSearchParams): CharacterRoute {
  const character = params.get("character") ?? undefined;
  if (!character) {
    const action = params.get("action");
    return isAction(action) ? { action } : {};
  }
  const flowParam = params.get("flow");
  const flow = flowParam && isSetupFlowId(flowParam) ? flowParam : undefined;
  if (!flow) return { character };
  const substep = Number(params.get("substep"));
  return {
    character,
    flow,
    substep: params.has("substep") && Number.isInteger(substep) && substep >= 0 ? substep : undefined,
    only: params.get("only") === "1",
  };
}

export function characterRouteHref(route: CharacterRoute): Route {
  const params = new URLSearchParams();
  if (route.character) {
    params.set("character", route.character);
    if (route.flow) {
      params.set("flow", route.flow);
      if (route.substep !== undefined) params.set("substep", String(route.substep));
      if (route.only) params.set("only", "1");
    }
  } else if (route.action) {
    params.set("action", route.action);
  }
  const query = params.toString();
  // Only the path is checked against the route list; the query string is free-form.
  return (query ? `${CHARACTERS_PATH}?${query}` : CHARACTERS_PATH) as Route;
}
