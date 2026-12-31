// The core mapper's socket requests (`client.mapper.*`), as the Map window sends them. The
// proxy's reference is core's docs/client/mapper.md. Each function returns what to tell the user
// or the data to show, and throws a RequestError when the proxy refused or answered oddly.

import type { Readable } from "svelte/store";

import { RequestError, type Connection, type ConnectionState } from "../protocol/connection";

/** The part of a connection the Map window uses: requests, and whether the session is view-only. */
export interface MapSource {
  request: Connection["request"];
  state: Readable<Pick<ConnectionState, "viewOnly">>;
}

const PREFIX = "client.mapper.";

type Json = Record<string, unknown>;

function isRecord(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function badAnswer(name: string): RequestError {
  return new RequestError("bad_response", `The proxy's answer to ${name} was not understood.`);
}

async function ask(
  source: Pick<MapSource, "request">,
  name: string,
  data?: Json,
): Promise<{ name: string; reply: Json }> {
  const full = `${PREFIX}${name}`;
  const reply = await source.request(full, data);
  if (!isRecord(reply)) throw badAnswer(full);
  return { name: full, reply };
}

async function startedMessage(
  source: Pick<MapSource, "request">,
  name: string,
  data: Json,
): Promise<string> {
  const { name: full, reply } = await ask(source, name, data);
  const message = reply["message"];
  if (typeof message !== "string") throw badAnswer(full);
  return message;
}

/** Start the mapper's goto to a room; resolves to the proxy's message. */
export function gotoRoom(source: Pick<MapSource, "request">, uid: string): Promise<string> {
  return startedMessage(source, "goto", { uid });
}

/** Start walking to a room (portals allowed); resolves to the proxy's message. */
export function walkToRoom(source: Pick<MapSource, "request">, uid: string): Promise<string> {
  return startedMessage(source, "walkto", { uid });
}

/** Stop the run in progress; resolves to what the proxy stopped. */
export async function stopRun(source: Pick<MapSource, "request">): Promise<string> {
  const { name, reply } = await ask(source, "stop");
  const stopped = reply["stopped"];
  if (
    !Array.isArray(stopped) ||
    !stopped.every((line): line is string => typeof line === "string")
  ) {
    throw badAnswer(name);
  }
  return stopped.length === 0 ? "Stopped." : stopped.join(" ");
}

/** The stored room with its exits and markers, as the proxy sends it. */
export async function roomDetails(
  source: Pick<MapSource, "request">,
  uid: string,
): Promise<Record<string, unknown>> {
  return (await ask(source, "room", { uid })).reply;
}

/** The room's note, or null when it has none. */
export async function readNote(
  source: Pick<MapSource, "request">,
  uid: string,
): Promise<string | null> {
  const { name, reply } = await ask(source, "note", { uid });
  const note = reply["note"];
  if (note === null) return null;
  if (typeof note !== "string") throw badAnswer(name);
  return note;
}

/** Set the room's note; an empty text removes it. Resolves to what to tell the user. */
export async function writeNote(
  source: Pick<MapSource, "request">,
  uid: string,
  text: string,
): Promise<string> {
  await ask(source, "note", { uid, text });
  return text === "" ? "Note removed." : "Note saved.";
}

/** What to tell the user about a failed request: the proxy's own message when it sent one. */
export function mapErrorText(error: unknown): string {
  if (!(error instanceof RequestError)) return "The map request failed.";
  if (error.code === "unknown_request") return "The proxy does not support this request.";
  return error.message === "" ? `The proxy refused the request (${error.code}).` : error.message;
}
