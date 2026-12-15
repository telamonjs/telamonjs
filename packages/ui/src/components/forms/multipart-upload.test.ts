import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { uploadMultipart, MissingETagError } from './multipart-upload'
import type { PresignedUpload, PresignedUploadPart } from './multipart-upload'

// A tiny XMLHttpRequest double: each `send` is recorded, the test answers it.
class FakeXHR {
  static sent: FakeXHR[] = []
  method = ''
  url = ''
  body: Blob | null = null
  status = 0
  aborted = false
  private headers: Record<string, string> = {}
  upload: { onprogress: ((e: { loaded: number }) => void) | null } = { onprogress: null }
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  ontimeout: (() => void) | null = null
  onabort: (() => void) | null = null
  open(method: string, url: string) {
    this.method = method
    this.url = url
  }
  send(body: Blob) {
    this.body = body
    FakeXHR.sent.push(this)
  }
  abort() {
    this.aborted = true
    this.onabort?.()
  }
  getResponseHeader(name: string) {
    return this.headers[name.toLowerCase()] ?? null
  }
  progress(loaded: number) {
    this.upload.onprogress?.({ loaded })
  }
  respond(status: number, etag?: string) {
    this.status = status
    if (etag) this.headers.etag = etag
    this.onload?.()
  }
  fail() {
    this.onerror?.()
  }
}

const flush = () => vi.advanceTimersByTimeAsync(0)
const inFlight = () => FakeXHR.sent.filter(x => x.status === 0 && !x.aborted)

function makeAdapter(overrides: Partial<PresignedUpload<string>> = {}) {
  let urls = 0
  const adapter = {
    createUpload: vi.fn(async () => ({
      uploadId: 'up-1',
      partSize: 10,
      partUrl: vi.fn(async (n: number) => `https://bucket/part-${n}?v=${++urls}`),
    })),
    completeUpload: vi.fn(async ({ parts }: { parts: PresignedUploadPart[] }) =>
      parts.map(p => `${p.partNumber}:${p.etag}`).join(',')
    ),
    abortUpload: vi.fn(async () => {}),
    concurrency: 2,
    ...overrides,
  }
  return adapter
}

// 25 bytes with partSize 10: parts of 10, 10 and 5 bytes
const file = new File(['a'.repeat(25)], 'video.mp4', { type: 'video/mp4' })

describe('uploadMultipart', () => {
  beforeEach(() => {
    FakeXHR.sent = []
    vi.useFakeTimers()
    vi.stubGlobal('XMLHttpRequest', FakeXHR)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    Reflect.deleteProperty(navigator, 'onLine')
  })

  it('splits the file by partSize and keeps at most `concurrency` parts in flight', async () => {
    const adapter = makeAdapter()
    const done = uploadMultipart(file, adapter)
    await flush()

    expect(FakeXHR.sent).toHaveLength(2)
    expect(FakeXHR.sent.map(x => [x.method, x.url, x.body?.size])).toEqual([
      ['PUT', 'https://bucket/part-1?v=1', 10],
      ['PUT', 'https://bucket/part-2?v=2', 10],
    ])

    FakeXHR.sent[0].respond(200, '"e1"')
    await flush()
    expect(FakeXHR.sent).toHaveLength(3)
    expect(FakeXHR.sent[2].body?.size).toBe(5)
    expect(inFlight()).toHaveLength(2)

    FakeXHR.sent[1].respond(200, '"e2"')
    FakeXHR.sent[2].respond(200, '"e3"')
    await expect(done).resolves.toBe('1:"e1",2:"e2",3:"e3"')
  })

  it('reports progress as the sum of every part, restarting a retried part from 0', async () => {
    const adapter = makeAdapter()
    const onProgress = vi.fn()
    const done = uploadMultipart(file, adapter, { onProgress, backoffMs: 10 })
    await flush()

    FakeXHR.sent[0].progress(4)
    FakeXHR.sent[1].progress(6)
    expect(onProgress).toHaveBeenLastCalledWith(10, 25)

    FakeXHR.sent[1].respond(503)
    await flush()
    expect(onProgress).toHaveBeenLastCalledWith(4, 25)

    FakeXHR.sent[0].respond(200, '"e1"')
    await flush()
    expect(onProgress).toHaveBeenLastCalledWith(10, 25)

    await vi.advanceTimersByTimeAsync(10)
    expect(FakeXHR.sent).toHaveLength(4) // part 3, then part 2 again
    FakeXHR.sent.slice(2).forEach((x, i) => x.respond(200, `"r${i}"`))
    await done
    expect(onProgress).toHaveBeenLastCalledWith(25, 25)
  })

  it('sends the parts to completeUpload sorted by partNumber', async () => {
    const adapter = makeAdapter({ concurrency: 3 })
    const done = uploadMultipart(file, adapter)
    await flush()
    FakeXHR.sent[2].respond(200, '"c"')
    FakeXHR.sent[0].respond(200, '"a"')
    FakeXHR.sent[1].respond(200, '"b"')
    await done
    expect(adapter.completeUpload).toHaveBeenCalledWith({
      uploadId: 'up-1',
      file,
      parts: [
        { partNumber: 1, etag: '"a"' },
        { partNumber: 2, etag: '"b"' },
        { partNumber: 3, etag: '"c"' },
      ],
    })
  })

  it('retries a part after a 503 with a fresh URL and exponential backoff', async () => {
    const adapter = makeAdapter({ concurrency: 1 })
    const small = new File(['abc'], 'a.txt')
    const done = uploadMultipart(small, adapter, { backoffMs: 100 })
    await flush()
    FakeXHR.sent[0].respond(503)
    await vi.advanceTimersByTimeAsync(99)
    expect(FakeXHR.sent).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(1)
    expect(FakeXHR.sent).toHaveLength(2)
    expect(FakeXHR.sent[1].url).toBe('https://bucket/part-1?v=2')

    FakeXHR.sent[1].fail() // network error: second attempt waits 200 ms
    await vi.advanceTimersByTimeAsync(199)
    expect(FakeXHR.sent).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(1)
    FakeXHR.sent[2].respond(200, '"ok"')
    await expect(done).resolves.toBe('1:"ok"')
    expect(adapter.abortUpload).not.toHaveBeenCalled()
  })

  it('retries when signing a part URL fails (the app server is unreachable too)', async () => {
    const partUrl = vi
      .fn<(n: number) => Promise<string>>()
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValue('https://bucket/part-1')
    const adapter = makeAdapter({
      concurrency: 1,
      createUpload: vi.fn(async () => ({ uploadId: 'up-1', partSize: 10, partUrl })),
    })
    const done = uploadMultipart(new File(['abc'], 'a.txt'), adapter, { backoffMs: 100 })
    await vi.advanceTimersByTimeAsync(100)
    expect(partUrl).toHaveBeenCalledTimes(2)
    FakeXHR.sent[0].respond(200, '"e1"')
    await expect(done).resolves.toBe('1:"e1"')
    expect(adapter.abortUpload).not.toHaveBeenCalled()
  })

  it('waits for the browser to come back online before retrying', async () => {
    let online = true
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => online })
    const adapter = makeAdapter({ concurrency: 1 })
    const done = uploadMultipart(new File(['abc'], 'a.txt'), adapter, { backoffMs: 1 })
    await flush()

    online = false
    FakeXHR.sent[0].fail()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(FakeXHR.sent).toHaveLength(1)

    online = true
    window.dispatchEvent(new Event('online'))
    await vi.advanceTimersByTimeAsync(1)
    expect(FakeXHR.sent).toHaveLength(2)
    FakeXHR.sent[1].respond(200, '"ok"')
    await expect(done).resolves.toBe('1:"ok"')
  })

  it('fails at once on a 403 and aborts the multipart upload', async () => {
    const adapter = makeAdapter()
    const done = uploadMultipart(file, adapter)
    const failed = expect(done).rejects.toThrow(/403/)
    await flush()
    FakeXHR.sent[0].respond(403)
    await failed
    expect(FakeXHR.sent).toHaveLength(2)
    expect(FakeXHR.sent[1].aborted).toBe(true)
    expect(adapter.abortUpload).toHaveBeenCalledTimes(1)
    expect(adapter.abortUpload).toHaveBeenCalledWith('up-1')
    expect(adapter.completeUpload).not.toHaveBeenCalled()
  })

  it('rejects a 2xx without a readable ETag, pointing at the bucket CORS', async () => {
    const adapter = makeAdapter({ concurrency: 1 })
    const done = uploadMultipart(new File(['abc'], 'a.txt'), adapter)
    const failed = expect(done).rejects.toBeInstanceOf(MissingETagError)
    await flush()
    FakeXHR.sent[0].respond(200)
    await failed
    await expect(done).rejects.toThrow(/ETag/)
    expect(FakeXHR.sent).toHaveLength(1)
    expect(adapter.abortUpload).toHaveBeenCalledTimes(1)
  })

  it('aborts in-flight parts and the multipart upload once when the signal fires', async () => {
    const adapter = makeAdapter()
    const controller = new AbortController()
    const done = uploadMultipart(file, adapter, { signal: controller.signal })
    const failed = expect(done).rejects.toMatchObject({ name: 'AbortError' })
    await flush()
    controller.abort()
    await failed
    expect(FakeXHR.sent.every(x => x.aborted)).toBe(true)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(FakeXHR.sent).toHaveLength(2)
    expect(adapter.abortUpload).toHaveBeenCalledTimes(1)
  })

  it('aborts a pending retry wait', async () => {
    const adapter = makeAdapter({ concurrency: 1 })
    const controller = new AbortController()
    const done = uploadMultipart(new File(['abc'], 'a.txt'), adapter, { signal: controller.signal })
    const failed = expect(done).rejects.toMatchObject({ name: 'AbortError' })
    await flush()
    FakeXHR.sent[0].respond(500)
    controller.abort()
    await failed
    await vi.advanceTimersByTimeAsync(60_000)
    expect(FakeXHR.sent).toHaveLength(1)
    expect(adapter.abortUpload).toHaveBeenCalledTimes(1)
  })

  it('gives up after `retries` attempts and aborts the multipart upload', async () => {
    const adapter = makeAdapter({ concurrency: 1 })
    const done = uploadMultipart(new File(['abc'], 'a.txt'), adapter, { retries: 2, backoffMs: 1 })
    const failed = expect(done).rejects.toThrow(/500/)
    for (let i = 0; i < 3; i++) {
      await vi.advanceTimersByTimeAsync(10)
      FakeXHR.sent[i].respond(500)
    }
    await failed
    expect(FakeXHR.sent).toHaveLength(3)
    expect(adapter.abortUpload).toHaveBeenCalledTimes(1)
  })

  it('swallows an abortUpload failure and keeps the original error', async () => {
    const adapter = makeAdapter({ concurrency: 1, abortUpload: vi.fn(async () => { throw new Error('gone') }) })
    const done = uploadMultipart(new File(['abc'], 'a.txt'), adapter)
    const failed = expect(done).rejects.toThrow(/403/)
    await flush()
    FakeXHR.sent[0].respond(403)
    await failed
  })
})
