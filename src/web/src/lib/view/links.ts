// Runs a link's command as a socket call: a view link, a window menu item and an output link
// all go through here, so the proxy's refusal (a view-only session) shows the same way.

import { CallError, NOT_SENT_TEXT } from "../protocol/connection";
import type { Reply } from "../protocol/types";
import type { ViewLink } from "./model";

export type LinkCall = (command: string, args?: string | string[] | null) => Promise<Reply>;

type Lines = Reply["lines"];

function say(message: string): Lines {
  return [[{ text: message, fg: null, bg: null, bold: false }]];
}

/** The lines that say a command or link was refused because the connection is not open. */
export function notSentLines(): Lines {
  return say(NOT_SENT_TEXT);
}

/** Runs the link and returns the lines to show as its result; it never throws. */
export async function callLink(call: LinkCall | undefined, link: ViewLink): Promise<Lines> {
  if (call === undefined) return say("Links need a connection.");
  try {
    return (await call(link.command, link.args)).lines;
  } catch (error) {
    if (error instanceof CallError && error.reply !== null && error.reply.lines.length > 0) {
      return error.reply.lines;
    }
    return say(error instanceof Error ? error.message : String(error));
  }
}

/** The tooltip of a link: the proxy's full command line, else the command and args joined. */
export function linkTitle(link: ViewLink, hint: string | undefined = link.hint): string {
  if (hint !== undefined && hint !== "") return hint;
  const args = typeof link.args === "string" ? [link.args] : (link.args ?? []);
  return [link.command, ...args].join(" ");
}

/** A span's tooltip with the action hint under it; the hint alone when there is no tooltip. */
export function withTooltip(tooltip: string | undefined, action: string): string {
  return tooltip !== undefined && tooltip !== "" ? `${tooltip}\n${action}` : action;
}
