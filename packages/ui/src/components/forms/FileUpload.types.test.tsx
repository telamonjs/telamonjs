/**
 * Type-level tests for `FileUpload`'s `presigned` prop: an adapter typed with its own
 * result passes without a cast. Type-checked by `pnpm type-check` (`tsconfig.typetest.json`);
 * the runtime assertion only keeps vitest happy.
 */
import { describe, expect, it } from 'vitest'
import { FileUpload } from './FileUpload'
import type { PresignedUpload } from './multipart-upload'

const videos: PresignedUpload<{ key: string }> = {
  createUpload: async () => ({ uploadId: 'u', partSize: 5 * 1024 * 1024, partUrl: async n => `https://b/${n}` }),
  completeUpload: async ({ uploadId, parts }) => ({ key: `${uploadId}/${parts.length}` }),
  abortUpload: async () => {},
  onComplete: (result, file) => void [result.key.toUpperCase(), file.name],
  concurrency: 4,
}

export const typed = <FileUpload presigned={videos} accept='video/*' />

// @ts-expect-error -- completeUpload must resolve what onComplete receives
export const mismatched: PresignedUpload<{ key: string }> = { ...videos, completeUpload: async () => ({ id: 1 }) }

describe('FileUpload types', () => {
  it('compiles', () => {
    expect(typed).toBeTruthy()
    expect(mismatched).toBeTruthy()
  })
})
