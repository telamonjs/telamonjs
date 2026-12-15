/**
 * Direct-to-storage multipart upload (S3-style presigned part URLs).
 *
 * Plain async code, no React: `FileUpload` drives it through its `presigned` prop.
 * The app's server creates/completes/aborts the multipart upload and signs one
 * URL per part; the browser PUTs each part straight to the bucket.
 */

import { logger } from '../../utils/logger'

export interface PresignedUploadSession {
  uploadId: string
  /** Bytes per part (the last one is smaller). S3 needs >= 5 MiB except the last. */
  partSize: number
  /** A presigned PUT URL for part `partNumber` (1-based). Called again on a retry, since URLs expire. */
  partUrl(partNumber: number): Promise<string>
}

export interface PresignedUploadPart {
  partNumber: number
  etag: string
}

export interface PresignedUpload<R = unknown> {
  createUpload(file: File): Promise<PresignedUploadSession>
  completeUpload(input: { uploadId: string; parts: PresignedUploadPart[]; file: File }): Promise<R>
  abortUpload(uploadId: string): Promise<void>
  /** Called with what completeUpload resolved */
  onComplete?(result: R, file: File): void
  /** Parts in flight per file. Default 3 */
  concurrency?: number
}

export interface UploadMultipartOptions {
  signal?: AbortSignal
  onProgress?: (loadedBytes: number, totalBytes: number) => void
  /** Retries per part on network errors, timeouts, 5xx, 408 and 429. Default 5 */
  retries?: number
  /** First retry delay; doubles each attempt, capped at 30 s. Default 1000 */
  backoffMs?: number
}

/** A part was stored but its ETag is unreadable: the bucket CORS does not expose `ETag`. */
export class MissingETagError extends Error {
  constructor() {
    super('The storage response has no readable ETag header: the bucket CORS must expose "ETag"')
    this.name = 'MissingETagError'
  }
}

class PartError extends Error {
  constructor(
    message: string,
    readonly retryable: boolean
  ) {
    super(message)
  }
}

const MAX_BACKOFF_MS = 30_000
const abortError = () => new DOMException('The upload was aborted', 'AbortError')

/** Resolves when `start` calls `done`; rejects with an AbortError when `signal` fires first. */
function abortable(signal: AbortSignal, start: (done: () => void) => () => void): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError())
    const stop = start(() => {
      stop()
      signal.removeEventListener('abort', onAbort)
      resolve()
    })
    function onAbort() {
      stop()
      reject(abortError())
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}

const sleep = (ms: number, signal: AbortSignal) =>
  abortable(signal, done => {
    const timer = setTimeout(done, ms)
    return () => clearTimeout(timer)
  })

const waitOnline = (signal: AbortSignal) =>
  typeof navigator === 'undefined' || navigator.onLine !== false
    ? Promise.resolve()
    : abortable(signal, done => {
        window.addEventListener('online', done)
        return () => window.removeEventListener('online', done)
      })

/** PUTs `blob` with XMLHttpRequest (fetch has no upload progress) and resolves its ETag. */
function putPart(url: string, blob: Blob, signal: AbortSignal, onProgress: (loaded: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(abortError())
    const xhr = new XMLHttpRequest()
    const onAbort = () => xhr.abort()
    const settle = (fn: () => void) => {
      signal.removeEventListener('abort', onAbort)
      fn()
    }
    xhr.open('PUT', url)
    xhr.upload.onprogress = e => onProgress(e.loaded)
    xhr.onload = () =>
      settle(() => {
        const { status } = xhr
        if (status >= 200 && status < 300) {
          const etag = xhr.getResponseHeader('ETag')
          return etag ? resolve(etag) : reject(new MissingETagError())
        }
        const retryable = status >= 500 || status === 408 || status === 429
        reject(new PartError(`Part upload failed with HTTP ${status}`, retryable))
      })
    xhr.onerror = () => settle(() => reject(new PartError('Part upload failed: network error', true)))
    xhr.ontimeout = () => settle(() => reject(new PartError('Part upload timed out', true)))
    xhr.onabort = () => settle(() => reject(abortError()))
    signal.addEventListener('abort', onAbort, { once: true })
    xhr.send(blob)
  })
}

/**
 * Uploads `file` in parts straight to storage and resolves what `adapter.completeUpload`
 * resolves. On abort or on a final failure it calls `adapter.abortUpload` once and rejects
 * (an `AbortError` DOMException for an abort).
 */
export async function uploadMultipart<R>(
  file: File,
  adapter: PresignedUpload<R>,
  { signal, onProgress, retries = 5, backoffMs = 1000 }: UploadMultipartOptions = {}
): Promise<R> {
  if (signal?.aborted) throw abortError()
  const { uploadId, partSize, partUrl } = await adapter.createUpload(file)

  // One internal signal: the caller's abort or the first hard failure stops every part
  const controller = new AbortController()
  const forwardAbort = () => controller.abort()
  signal?.addEventListener('abort', forwardAbort, { once: true })
  if (signal?.aborted) controller.abort()

  const count = Math.max(1, Math.ceil(file.size / partSize))
  const loaded = new Array<number>(count).fill(0)
  const report = () => onProgress?.(loaded.reduce((a, b) => a + b, 0), file.size)
  const parts: PresignedUploadPart[] = []

  const sendPart = async (index: number): Promise<string> => {
    const blob = file.slice(index * partSize, (index + 1) * partSize)
    for (let attempt = 0; ; attempt++) {
      try {
        // Signed per attempt (URLs expire); a failure to sign during an outage is retried too
        const url = await partUrl(index + 1)
        const etag = await putPart(url, blob, controller.signal, bytes => {
          loaded[index] = bytes
          report()
        })
        loaded[index] = blob.size
        report()
        return etag
      } catch (error) {
        loaded[index] = 0
        report()
        // putPart only rejects with PartError, MissingETagError or an abort; anything else came from partUrl
        const retryable =
          error instanceof PartError
            ? error.retryable
            : !(error instanceof MissingETagError) && !controller.signal.aborted
        if (!retryable || attempt >= retries) throw error
      }
      await waitOnline(controller.signal)
      await sleep(Math.min(backoffMs * 2 ** attempt, MAX_BACKOFF_MS), controller.signal)
    }
  }

  let next = 0
  const worker = async () => {
    while (next < count) {
      const index = next++
      parts.push({ partNumber: index + 1, etag: await sendPart(index) })
    }
  }

  try {
    if (controller.signal.aborted) throw abortError()
    const workers = Math.max(1, Math.min(adapter.concurrency ?? 3, count))
    await Promise.all(Array.from({ length: workers }, worker))
    parts.sort((a, b) => a.partNumber - b.partNumber)
    return await adapter.completeUpload({ uploadId, parts, file })
  } catch (error) {
    controller.abort()
    await adapter.abortUpload(uploadId).catch((abortFailure: unknown) =>
      logger.error('[FileUpload] abortUpload failed', {
        error: abortFailure instanceof Error ? abortFailure : String(abortFailure),
      })
    )
    throw signal?.aborted ? abortError() : error
  } finally {
    signal?.removeEventListener('abort', forwardAbort)
  }
}
