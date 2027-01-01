// The core mapper's run topic (`client.mapper.run`): it says when a run starts, so the Map window
// can glide back to the character whoever started the run. The rule is core's docs/client/mapper.md,
// "I want to know when a run starts".

import type { Connection } from "../protocol/connection";

/** The topic that reports the newest run: `{"id": "<text>"}`, or null until the first run. */
export const RUN_TOPIC = "client.mapper.run";

/** The run's id, or null for null or anything that is not `{id: <text>}`. */
function runId(data: unknown): string | null {
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  const id = (data as Record<string, unknown>)["id"];
  return typeof id === "string" ? id : null;
}

/**
 * Follow the run topic and call `onrun` when a run starts. A snapshot is not news, so it only
 * remembers the id; an update is a start when its id is not null and differs from the remembered
 * one. Returns the function that stops following.
 */
export function followRuns(source: Pick<Connection, "watch">, onrun: () => void): () => void {
  let last: string | null = null;
  return source.watch(
    RUN_TOPIC,
    (data) => {
      const id = runId(data);
      if (id !== null && id !== last) onrun();
      last = id;
    },
    (data) => {
      last = runId(data);
    },
  );
}
