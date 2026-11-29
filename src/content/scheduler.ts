/**
 * Main-thread-friendly task scheduler using requestIdleCallback with bounded
 * per-slice time budgets and clean cancellation for SPA route transitions.
 */

export type ScheduledTask = () => void;

export interface CancelableDebounced<TArgs extends unknown[]> {
  (...args: TArgs): void;
  cancel: () => void;
}

/**
 * Creates a debounced callback whose pending timer can be cancelled cleanly on teardown.
 * @param fn - Target function
 * @param delayMs - Wait interval in milliseconds
 * @returns Debounced function with `.cancel()`
 */
export function createDebounced<TArgs extends unknown[]>(
  fn: (...args: TArgs) => void,
  delayMs: number
): CancelableDebounced<TArgs> {
  let timerId: ReturnType<typeof setTimeout> | null = null;

  const debounced = (...args: TArgs): void => {
    if (timerId !== null) clearTimeout(timerId);
    timerId = setTimeout(() => {
      timerId = null;
      fn(...args);
    }, delayMs);
  };

  debounced.cancel = (): void => {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  };

  return debounced;
}

/**
 * Queues non-urgent DOM/scoring tasks into bounded browser idle frames (max ~6ms per slice)
 * so scrolling, typing, and animations on heavy webpages remain responsive.
 */
export class IdleChunkScheduler {
  private queue: ScheduledTask[] = [];
  private pendingIdleId: number | null = null;
  private pendingTimerId: ReturnType<typeof setTimeout> | null = null;
  private destroyed = false;

  /**
   * Appends a unit of work and ensures an idle flush is scheduled.
   * @param task - Work callback
   */
  public enqueue(task: ScheduledTask): void {
    if (this.destroyed) return;
    this.queue.push(task);
    this.scheduleFlush();
  }

  /**
   * Cancels all queued work and pending browser callbacks without permanently disabling the scheduler.
   */
  public clearPending(): void {
    this.queue.length = 0;
    if (this.pendingIdleId !== null && typeof cancelIdleCallback === 'function') {
      cancelIdleCallback(this.pendingIdleId);
      this.pendingIdleId = null;
    }
    if (this.pendingTimerId !== null) {
      clearTimeout(this.pendingTimerId);
      this.pendingTimerId = null;
    }
  }

  /**
   * Permanently cancels pending work during content script teardown.
   */
  public destroy(): void {
    this.destroyed = true;
    this.clearPending();
  }

  /**
   * Schedules the next idle execution window using requestIdleCallback or a 16ms fallback.
   */
  private scheduleFlush(): void {
    if (this.pendingIdleId !== null || this.pendingTimerId !== null || this.queue.length === 0) {
      return;
    }

    if (typeof requestIdleCallback === 'function') {
      this.pendingIdleId = requestIdleCallback(
        (deadline) => {
          this.pendingIdleId = null;
          this.drainSlice(deadline);
        },
        { timeout: 350 }
      );
    } else {
      this.pendingTimerId = setTimeout(() => {
        this.pendingTimerId = null;
        const start = performance.now();
        this.drainSlice({
          didTimeout: false,
          timeRemaining: () => Math.max(0, 6 - (performance.now() - start))
        });
      }, 16);
    }
  }

  /**
   * Executes queued callbacks until the idle budget expires or the queue empties.
   * @param deadline - IdleDeadline or fallback budget object
   */
  private drainSlice(deadline: { timeRemaining: () => number; didTimeout: boolean }): void {
    if (this.destroyed) return;
    let ran = 0;

    while (this.queue.length > 0 && (deadline.timeRemaining() > 1.5 || (deadline.didTimeout && ran === 0))) {
      const next = this.queue.shift();
      if (!next) break;
      next();
      ran += 1;
    }

    if (this.queue.length > 0) {
      this.scheduleFlush();
    }
  }
}
