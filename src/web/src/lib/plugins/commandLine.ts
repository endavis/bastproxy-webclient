import type { PluginArgument, PluginCommand } from "./plugins";

/** What the user entered per argument name: text, or true/false for a switch. */
export type ArgumentValues = Readonly<Record<string, string | boolean | undefined>>;

/** A switch takes no value: its option is either on the line or not (argparse `store_true`). */
export function isSwitch(argument: PluginArgument): boolean {
  return (
    argument.flags.length > 0 && (argument.nargs === 0 || typeof argument.default === "boolean")
  );
}

/** An argument that takes several values. */
export function isMulti(argument: PluginArgument): boolean {
  const { nargs } = argument;
  return nargs === "*" || nargs === "+" || (typeof nargs === "number" && nargs > 1);
}

/** The text with quotes around it when it is empty or holds a space, quote or backslash. */
export function quoteArgument(value: string): string {
  if (value !== "" && !/[\s"'\\]/.test(value)) return value;
  return `"${value.replace(/["\\]/g, "\\$&")}"`;
}

function entered(argument: PluginArgument, values: ArgumentValues): string {
  const value = values[argument.name];
  return typeof value === "string" ? value.trim() : "";
}

function words(argument: PluginArgument, values: ArgumentValues): string[] {
  const value = entered(argument, values);
  if (value === "") return [];
  return isMulti(argument) ? value.split(/\s+/) : [value];
}

/**
 * The names of the required arguments that have no value yet. A switch is never missing: off is
 * an answer.
 */
export function missingRequired(command: PluginCommand, values: ArgumentValues): string[] {
  return command.arguments
    .filter(
      (argument) => argument.required && !isSwitch(argument) && entered(argument, values) === "",
    )
    .map((argument) => argument.name);
}

/**
 * The line to type for the command with these values. Options come as `--flag value` (the first
 * flag), positionals follow in order. When a positional value starts with `-`, they follow a
 * `--` so the proxy does not read them as options. An empty optional value is left out.
 */
export function buildCommand(command: PluginCommand, values: ArgumentValues): string {
  const options: string[] = [];
  const positionals: string[] = [];
  for (const argument of command.arguments) {
    const flag = argument.flags[0];
    if (flag !== undefined) {
      if (isSwitch(argument)) {
        if (values[argument.name] === true) options.push(flag);
      } else {
        const list = words(argument, values);
        if (list.length > 0) options.push(flag, ...list.map(quoteArgument));
      }
    } else {
      positionals.push(...words(argument, values).map(quoteArgument));
    }
  }
  const dashed = positionals.some((word) => word.startsWith("-"));
  const parts = dashed
    ? [command.command, ...options, "--", ...positionals]
    : [command.command, ...positionals, ...options];
  return parts.join(" ");
}
