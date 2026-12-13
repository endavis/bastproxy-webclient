import { getContext, setContext, tick } from "svelte";

/** True when the element is scrolled to its end, give or take a few pixels of rounding. */
export function atBottom(element: HTMLElement): boolean {
  return element.scrollHeight - element.scrollTop - element.clientHeight <= 4;
}

/**
 * Keeps a scroller pinned to its end while the reader stays there: an update follows the end,
 * a scroll up lets go, and a scroll back to the end pins again. Same rules as the output panel.
 */
export class EndFollower {
  pinned = true;
  private scroller: HTMLElement | undefined;
  // Where the scroller last was when this follower scrolled it or saw it scroll. A scroll event
  // that lands above it is the reader scrolling up; one that does not is the layout growing.
  private lastTop: number | undefined;
  private settleFrame: number | undefined;

  /** Starts following a scroller and scrolls it to the end; the returned function stops. */
  attach(scroller: HTMLElement): () => void {
    this.scroller = scroller;
    const listener = (): void => {
      this.onscroll();
    };
    scroller.addEventListener("scroll", listener);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        if (this.pinned) this.scrollToEnd();
      });
      observer.observe(scroller);
    }
    void tick().then(() => {
      if (this.scroller === scroller) this.scrollToEnd();
    });
    return () => {
      scroller.removeEventListener("scroll", listener);
      observer?.disconnect();
      if (this.settleFrame !== undefined && typeof cancelAnimationFrame !== "undefined") {
        cancelAnimationFrame(this.settleFrame);
      }
      this.settleFrame = undefined;
      if (this.scroller === scroller) this.scroller = undefined;
    };
  }

  onscroll(): void {
    const box = this.scroller;
    if (!box) return;
    if (atBottom(box)) {
      this.pinned = true;
    } else if (this.lastTop === undefined || box.scrollTop < this.lastTop - 1) {
      this.pinned = false;
    }
    this.lastTop = box.scrollTop;
  }

  /** The content changed: follow the end when the reader is still there. */
  update(): void {
    if (!this.pinned) return;
    void tick().then(() => {
      if (this.pinned) this.scrollToEnd();
    });
  }

  /** The reader is shown something new (another tab): open it at the end. */
  reveal(): void {
    this.pinned = true;
    void tick().then(() => {
      this.scrollToEnd();
    });
  }

  private jump(): void {
    const box = this.scroller;
    if (!box) return;
    box.scrollTop = box.scrollHeight;
    this.lastTop = box.scrollTop;
  }

  // Wrapped lines can finish laying out after the scroll, which grows the content under the
  // scroller. One follow-up scroll a frame later catches up when it is still pinned.
  private settle(): void {
    this.settleFrame = undefined;
    const box = this.scroller;
    if (this.pinned && box && !atBottom(box)) this.jump();
  }

  private scrollToEnd(): void {
    if (!this.scroller) return;
    this.jump();
    this.pinned = true;
    if (typeof requestAnimationFrame !== "undefined" && this.settleFrame === undefined) {
      this.settleFrame = requestAnimationFrame(() => {
        this.settle();
      });
    }
  }
}

const FOLLOW = Symbol("view-follow");

/** Gives the view's descendants a function that opens the follow scroller at its end. */
export function setFollowContext(reveal: () => void): void {
  setContext(FOLLOW, reveal);
}

/** The reveal function of the enclosing followed view, or undefined outside one. */
export function getFollowContext(): (() => void) | undefined {
  return getContext<(() => void) | undefined>(FOLLOW);
}
