/** One block of a plugin's help text. */
export type HelpBlock =
  | { kind: "heading"; level: number; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "code"; text: string };

/** A piece of a line: plain text or the text between backticks. */
export interface InlineSegment {
  text: string;
  code: boolean;
}

/** The heading level of a `#` count: help headings start at h3, under the plugin's h2. */
function headingLevel(hashes: number): number {
  return Math.min(2 + hashes, 6);
}

/**
 * The help text as blocks: `#` headings (h3 and below), `-` or `*` lists, indented or fenced code
 * and paragraphs, which keep their line breaks. Plain text with none of these is one paragraph
 * per blank-line-separated chunk.
 */
export function helpBlocks(help: string): HelpBlock[] {
  const blocks: HelpBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] | null = null;
  let code: string[] | null = null;
  let fenced = false;

  const flush = (): void => {
    if (paragraph.length > 0) blocks.push({ kind: "paragraph", text: paragraph.join("\n") });
    if (list !== null) blocks.push({ kind: "list", items: list });
    if (code !== null) blocks.push({ kind: "code", text: code.join("\n") });
    paragraph = [];
    list = null;
    code = null;
  };

  for (const raw of help.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trimEnd();
    if (fenced) {
      if (line.trim().startsWith("```")) {
        fenced = false;
        flush();
      } else {
        (code ??= []).push(raw);
      }
      continue;
    }
    if (line.trim().startsWith("```")) {
      flush();
      fenced = true;
      code = [];
      continue;
    }
    if (line.trim() === "") {
      flush();
      continue;
    }
    const heading = /^(#{1,4})\s+(.*)$/.exec(line);
    if (heading?.[1] !== undefined && heading[2] !== undefined) {
      flush();
      blocks.push({ kind: "heading", level: headingLevel(heading[1].length), text: heading[2] });
      continue;
    }
    const item = /^\s{0,3}[-*]\s+(.*)$/.exec(line);
    if (item?.[1] !== undefined) {
      if (list === null) {
        flush();
        list = [];
      }
      list.push(item[1]);
      continue;
    }
    if (/^( {4}|\t)/.test(line) && paragraph.length === 0 && list === null) {
      if (code === null) code = [];
      code.push(line.replace(/^( {4}|\t)/, ""));
      continue;
    }
    if (code !== null) flush();
    if (list !== null && /^\s+\S/.test(line)) {
      list[list.length - 1] = `${list[list.length - 1] ?? ""} ${line.trim()}`;
      continue;
    }
    if (list !== null) flush();
    paragraph.push(line);
  }
  flush();
  return blocks;
}

/** The line split at backticks; an unmatched backtick stays in the text. */
export function inlineCode(line: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const parts = line.split("`");
  if (parts.length % 2 === 0) return [{ text: line, code: false }];
  parts.forEach((part, index) => {
    if (part !== "") segments.push({ text: part, code: index % 2 === 1 });
  });
  return segments;
}
