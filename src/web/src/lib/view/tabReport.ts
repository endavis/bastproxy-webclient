import { getContext, setContext } from "svelte";

/** Where a view window sends the tab it shows: the connection's report and forget for a topic. */
export interface TabReporter {
  report(tab: string): void;
  forget(tab: string): void;
}

const TAB_REPORT = Symbol("view-tab-report");

/** Gives the view's tab strips the reporter of the window that shows it. */
export function setTabReportContext(reporter: TabReporter | undefined): void {
  setContext(TAB_REPORT, reporter);
}

/** The reporter of the enclosing view window, or undefined outside one or without a connection. */
export function getTabReportContext(): TabReporter | undefined {
  return getContext<TabReporter | undefined>(TAB_REPORT);
}

/**
 * Follows the tab one strip shows and reports each one it moves to. The tab it leaves is
 * forgotten first, so going back to it reports it again; showing the same tab twice does not.
 */
export class ShownTab {
  private current: string | null = null;

  constructor(private readonly reporter: TabReporter | undefined) {}

  /** The strip now shows this tab, or none (null). */
  show(tab: string | null | undefined): void {
    const next = tab ?? null;
    if (next === this.current) {
      // Same tab on a re-render: report is a no-op while the connection remembers it, and
      // sends again when the proxy lost the earlier report (a new socket).
      if (next !== null) this.reporter?.report(next);
      return;
    }
    if (this.current !== null) this.reporter?.forget(this.current);
    this.current = next;
    if (next !== null) this.reporter?.report(next);
  }

  /** The strip went away: forget its tab so a strip that shows it later reports it. */
  clear(): void {
    if (this.current !== null) this.reporter?.forget(this.current);
    this.current = null;
  }
}
