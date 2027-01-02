"use client";

export const STORY_ASSET_TIMEOUT_MS = 8_000;

const FONT_TIMEOUT_MESSAGE =
  "ARCUS timed out waiting for fonts to load. Please try again.";
const IMAGE_LOAD_TIMEOUT_MESSAGE =
  "ARCUS timed out loading images for the workout image. Please try again.";
const IMAGE_DECODE_TIMEOUT_MESSAGE =
  "ARCUS timed out decoding images for the workout image. Please try again.";

export interface TimeoutScheduler<THandle = ReturnType<typeof globalThis.setTimeout>> {
  setTimeout: (callback: () => void, ms: number) => THandle;
  clearTimeout: (handle: THandle) => void;
  now: () => number;
}

export interface ImageWaitTarget {
  readonly complete: boolean;
  addEventListener: (
    type: "load" | "error",
    listener: () => void,
    options?: { once?: boolean },
  ) => void;
  removeEventListener: (type: "load" | "error", listener: () => void) => void;
  decode?: () => Promise<void>;
}

export interface StoryAssetWaitOptions<THandle = ReturnType<typeof globalThis.setTimeout>> {
  timeoutMs?: number;
  scheduler?: TimeoutScheduler<THandle>;
}

interface CancelScope {
  aborted: boolean;
  cancelers: Set<() => void>;
}

const defaultScheduler: TimeoutScheduler = {
  setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
  clearTimeout: (handle) => globalThis.clearTimeout(handle),
  now: () => Date.now(),
};

class StoryAssetTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StoryAssetTimeoutError";
  }
}

function abortScope(scope: CancelScope): void {
  if (scope.aborted) return;
  scope.aborted = true;
  for (const cancel of Array.from(scope.cancelers)) cancel();
  scope.cancelers.clear();
}

function waitWithDeadline<T, THandle>(
  promise: PromiseLike<T>,
  remainingMs: number,
  timeoutMessage: string,
  scheduler: TimeoutScheduler<THandle>,
  scope?: CancelScope,
): Promise<T> {
  if (scope?.aborted || remainingMs <= 0) {
    Promise.resolve(promise).catch(() => {});
    if (scope) abortScope(scope);
    return Promise.reject(new StoryAssetTimeoutError(timeoutMessage));
  }
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    let timerId: THandle | undefined;
    let hasTimer = false;
    const cleanup = () => {
      if (hasTimer) {
        hasTimer = false;
        scheduler.clearTimeout(timerId as THandle);
        timerId = undefined;
      }
      scope?.cancelers.delete(cancel);
    };
    const failTimeout = (propagateAbort: boolean) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (propagateAbort && scope) abortScope(scope);
      reject(new StoryAssetTimeoutError(timeoutMessage));
    };
    const cancel = () => failTimeout(false);
    scope?.cancelers.add(cancel);
    timerId = scheduler.setTimeout(() => failTimeout(true), remainingMs);
    if (!settled) hasTimer = true;
    Promise.resolve(promise).then(
      (value) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(value);
      },
      (error) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      },
    );
  });
}

type ImageEventOutcome = "complete" | "load" | "error" | "cancel";

function waitForImageEvent<THandle>(
  image: ImageWaitTarget,
  remainingMs: number,
  scheduler: TimeoutScheduler<THandle>,
  scope: CancelScope,
): Promise<ImageEventOutcome> {
  if (scope.aborted) return Promise.resolve("cancel");
  if (image.complete) return Promise.resolve("complete");
  if (remainingMs <= 0) {
    abortScope(scope);
    return Promise.reject(new StoryAssetTimeoutError(IMAGE_LOAD_TIMEOUT_MESSAGE));
  }
  return new Promise<ImageEventOutcome>((resolve, reject) => {
    let settled = false;
    let timerId: THandle | undefined;
    let hasTimer = false;
    const cleanup = () => {
      if (hasTimer) {
        hasTimer = false;
        scheduler.clearTimeout(timerId as THandle);
        timerId = undefined;
      }
      image.removeEventListener("load", onLoad);
      image.removeEventListener("error", onError);
      scope.cancelers.delete(cancel);
    };
    const finish = (outcome: ImageEventOutcome | "timeout") => {
      if (settled) return;
      settled = true;
      cleanup();
      if (outcome === "timeout") {
        abortScope(scope);
        reject(new StoryAssetTimeoutError(IMAGE_LOAD_TIMEOUT_MESSAGE));
        return;
      }
      resolve(outcome);
    };
    const onLoad = () => finish("load");
    const onError = () => finish("error");
    const cancel = () => finish("cancel");
    scope.cancelers.add(cancel);
    image.addEventListener("load", onLoad, { once: true });
    if (settled) return;
    image.addEventListener("error", onError, { once: true });
    if (settled) return;
    if (image.complete) {
      finish("complete");
      return;
    }
    timerId = scheduler.setTimeout(() => finish("timeout"), remainingMs);
    if (!settled) hasTimer = true;
  });
}

async function decodeImageSafely<THandle>(
  image: ImageWaitTarget,
  deadline: number,
  scheduler: TimeoutScheduler<THandle>,
  scope: CancelScope,
): Promise<void> {
  if (scope.aborted || typeof image.decode !== "function") return;
  const remainingMs = deadline - scheduler.now();
  if (remainingMs <= 0) {
    abortScope(scope);
    throw new StoryAssetTimeoutError(IMAGE_DECODE_TIMEOUT_MESSAGE);
  }
  try {
    await waitWithDeadline(image.decode(), remainingMs, IMAGE_DECODE_TIMEOUT_MESSAGE, scheduler, scope);
  } catch (error) {
    if (error instanceof StoryAssetTimeoutError) throw error;
    /* The card includes an initials fallback. */
  }
}

async function waitForImageReady<THandle>(
  image: ImageWaitTarget,
  deadline: number,
  scheduler: TimeoutScheduler<THandle>,
  scope: CancelScope,
): Promise<void> {
  const outcome = await waitForImageEvent(image, deadline - scheduler.now(), scheduler, scope);
  if (outcome === "complete" && !scope.aborted) {
    await decodeImageSafely(image, deadline, scheduler, scope);
  }
}

async function waitForStoryAssetsWithScheduler<THandle>(
  node: Pick<HTMLElement, "querySelectorAll">,
  fontsReady: PromiseLike<unknown>,
  timeoutMs: number,
  scheduler: TimeoutScheduler<THandle>,
): Promise<void> {
  const deadline = scheduler.now() + timeoutMs;
  await waitWithDeadline(fontsReady, deadline - scheduler.now(), FONT_TIMEOUT_MESSAGE, scheduler);
  const images: ImageWaitTarget[] = Array.from(node.querySelectorAll("img"));
  const scope: CancelScope = { aborted: false, cancelers: new Set() };
  try {
    await Promise.all(images.map((image) => waitForImageReady(image, deadline, scheduler, scope)));
  } finally {
    abortScope(scope);
  }
}

export function waitForStoryAssets<THandle = ReturnType<typeof globalThis.setTimeout>>(
  node: Pick<HTMLElement, "querySelectorAll">,
  fontsReady: PromiseLike<unknown>,
  options: StoryAssetWaitOptions<THandle> = {},
): Promise<void> {
  const timeoutMs = options.timeoutMs ?? STORY_ASSET_TIMEOUT_MS;
  if (options.scheduler) {
    return waitForStoryAssetsWithScheduler(node, fontsReady, timeoutMs, options.scheduler);
  }
  return waitForStoryAssetsWithScheduler(node, fontsReady, timeoutMs, defaultScheduler);
}

/** Render at a fixed 540 × 960 source size, then upscale for story platforms. */
export async function generateStoryImage(node: HTMLElement): Promise<Blob> {
  if (typeof document === "undefined") throw new Error("Image export is only available in a browser.");

  await waitForStoryAssets(node, document.fonts.ready);

  const { toBlob } = await import("html-to-image");
  const blob = await toBlob(node, {
    pixelRatio: 3,
    cacheBust: true,
    quality: 0.95,
    backgroundColor: "#09090b",
    width: 540,
    height: 960,
  });
  if (!blob) throw new Error("ARCUS could not create the workout image. Please try again.");
  return blob;
}

export function downloadImage(blob: Blob, filename: string): void {
  if (typeof window === "undefined") throw new Error("Image export is only available in a browser.");
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function shareOrDownloadImage(blob: Blob, filename: string): Promise<{ shared: boolean }> {
  if (typeof window === "undefined") throw new Error("Image export is only available in a browser.");
  const file = new File([blob], filename, { type: "image/png" });
  let canShareFiles = false;
  try { canShareFiles = typeof navigator.share === "function" && Boolean(navigator.canShare?.({ files: [file] })); }
  catch { canShareFiles = false; }
  if (canShareFiles) {
    await navigator.share({ files: [file], title: "ARCUS Workout" });
    return { shared: true };
  }
  downloadImage(blob, filename);
  return { shared: false };
}
