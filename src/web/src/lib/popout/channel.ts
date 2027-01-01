import { isReplyLines } from "../protocol/types";
import type { Reply } from "../protocol/types";
import type { PopoutTarget } from "./target";

/** The BroadcastChannel the main page and its popped-out pages talk on. */
export const CHANNEL_NAME = "bastproxy-webclient.popout";

/** What a popped page may change in the window's saved state; the values are checked by the receiver. */
export interface PopoutPatch {
  fontFamily?: unknown;
  fontSize?: unknown;
  colors?: unknown;
  transparency?: unknown;
  activeTab?: unknown;
  mapZoom?: unknown;
}

const PATCH_KEYS = [
  "fontFamily",
  "fontSize",
  "colors",
  "transparency",
  "activeTab",
  "mapZoom",
] as const;

export type PopoutMessage =
  | { v: 1; type: "alive" | "bye" | "return" | "close"; kind: PopoutTarget["kind"]; id: string }
  | { v: 1; type: "patch"; kind: PopoutTarget["kind"]; id: string; patch: PopoutPatch }
  | { v: 1; type: "result"; kind: PopoutTarget["kind"]; id: string; lines: Reply["lines"] }
  | { v: 1; type: "ping" };

/** A message from an untrusted value (any same-origin page can post), or null when it is not one. */
export function parsePopoutMessage(value: unknown): PopoutMessage | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (record["v"] !== 1) return null;
  const type = record["type"];
  if (type === "ping") return { v: 1, type };
  const { kind, id } = record;
  if (kind !== "topic" && kind !== "plugin") return null;
  if (typeof id !== "string" || id === "") return null;
  if (type === "alive" || type === "bye" || type === "return" || type === "close") {
    return { v: 1, type, kind, id };
  }
  if (type === "patch") {
    const raw = record["patch"];
    if (typeof raw !== "object" || raw === null) return null;
    const patch: Record<string, unknown> = {};
    for (const key of PATCH_KEYS) {
      if (key in raw) patch[key] = (raw as Record<string, unknown>)[key];
    }
    return { v: 1, type, kind, id, patch };
  }
  if (type === "result") {
    const lines = record["lines"];
    if (!isReplyLines(lines)) return null;
    return { v: 1, type, kind, id, lines: lines as Reply["lines"] };
  }
  return null;
}

export interface PopoutChannel {
  post(message: PopoutMessage): void;
  /** Listen for valid messages; the returned function stops it. */
  listen(handler: (message: PopoutMessage) => void): () => void;
  close(): void;
}

/** The part of a BroadcastChannel this module uses. */
export interface ChannelLike {
  postMessage(message: unknown): void;
  addEventListener(type: "message", handler: (event: MessageEvent) => void): void;
  removeEventListener(type: "message", handler: (event: MessageEvent) => void): void;
  close(): void;
}

function browserChannel(): ((name: string) => ChannelLike) | undefined {
  return typeof BroadcastChannel === "undefined" ? undefined : (name) => new BroadcastChannel(name);
}

/** Open the channel, or null when the browser has no BroadcastChannel. Invalid messages are ignored. */
export function openPopoutChannel(
  create: ((name: string) => ChannelLike) | undefined = browserChannel(),
): PopoutChannel | null {
  if (create === undefined) return null;
  const channel = create(CHANNEL_NAME);
  return {
    post(message) {
      channel.postMessage(message);
    },
    listen(handler) {
      const onmessage = (event: MessageEvent): void => {
        const message = parsePopoutMessage(event.data);
        if (message !== null) handler(message);
      };
      channel.addEventListener("message", onmessage);
      return () => {
        channel.removeEventListener("message", onmessage);
      };
    },
    close() {
      channel.close();
    },
  };
}
