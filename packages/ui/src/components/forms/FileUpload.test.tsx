import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { render, screen, waitFor, fireEvent } from '../../test/test-utils'
import userEvent from '@testing-library/user-event'
import { FileUpload } from './FileUpload'
import { uploadMultipart, MissingETagError, type UploadMultipartOptions } from './multipart-upload'

vi.mock('./multipart-upload', async importOriginal => ({
  ...(await importOriginal<typeof import('./multipart-upload')>()),
  uploadMultipart: vi.fn(),
}))
const mockedUploadMultipart = vi.mocked(uploadMultipart)

describe('FileUpload', () => {
  const mockOnChange = vi.fn()

  beforeEach(() => {
    mockOnChange.mockClear()
    global.URL.createObjectURL = vi.fn(() => 'blob:mock-url')
    global.URL.revokeObjectURL = vi.fn()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Rendering', () => {
    it('renders drop zone', () => {
      render(<FileUpload value={[]} onChange={mockOnChange} />)

      expect(
        screen.getByText('Clique para enviar ou arraste e solte')
      ).toBeInTheDocument()
    })

    it('shows accepted file types', () => {
      render(<FileUpload value={[]} onChange={mockOnChange} accept='image/*' />)

      expect(screen.getByText(/Extensões: image\/\*/)).toBeInTheDocument()
    })

    it('shows max file size', () => {
      render(
        <FileUpload
          value={[]}
          onChange={mockOnChange}
          maxSize={5 * 1024 * 1024}
        />
      )

      expect(screen.getByText(/Limite: 5.0 MB/)).toBeInTheDocument()
    })

    it('shows max files count', () => {
      render(<FileUpload value={[]} onChange={mockOnChange} maxFiles={3} />)

      expect(screen.getByText(/Máx\.: 3 arquivos/)).toBeInTheDocument()
    })

    it('shows error message', () => {
      render(
        <FileUpload
          value={[]}
          onChange={mockOnChange}
          error='Invalid file type'
        />
      )

      expect(screen.getByText('Invalid file type')).toBeInTheDocument()
    })
  })

  describe('File Selection', () => {
    it('handles single file selection', async () => {
      const user = userEvent.setup({ delay: null })

      render(<FileUpload value={[]} onChange={mockOnChange} />)

      const file = new File(['content'], 'test.txt', { type: 'text/plain' })
      const input = screen.getByLabelText('File upload input')

      await user.upload(input, file)

      await waitFor(() => {
        expect(mockOnChange).toHaveBeenCalled()
      })
    })

    it('handles multiple file selection', async () => {
      const user = userEvent.setup({ delay: null })

      render(<FileUpload value={[]} onChange={mockOnChange} multiple />)

      const file1 = new File(['content1'], 'test1.txt', { type: 'text/plain' })
      const file2 = new File(['content2'], 'test2.txt', { type: 'text/plain' })
      const input = screen.getByLabelText('File upload input')

      await user.upload(input, [file1, file2])

      await waitFor(() => {
        expect(mockOnChange).toHaveBeenCalled()
      })
    })

    it('creates preview for image files', async () => {
      const user = userEvent.setup({ delay: null })

      render(
        <FileUpload
          value={[]}
          onChange={mockOnChange}
          showPreview
          accept='image/*'
        />
      )

      const file = new File(['content'], 'test.jpg', { type: 'image/jpeg' })
      const input = screen.getByLabelText('File upload input')

      await user.upload(input, file)

      await waitFor(() => {
        expect(global.URL.createObjectURL).toHaveBeenCalled()
      })
    })
  })

  describe('File Validation', () => {
    it('validates file size', async () => {
      const user = userEvent.setup({ delay: null })

      render(
        <FileUpload
          value={[]}
          onChange={mockOnChange}
          maxSize={10} // 10 bytes
        />
      )

      const largeFile = new File(['a'.repeat(100)], 'large.txt', {
        type: 'text/plain',
      })
      const input = screen.getByLabelText('File upload input')

      await user.upload(input, largeFile)

      await waitFor(() => {
        expect(screen.getByText(/Arquivo muito grande/)).toBeInTheDocument()
      })
    })

    it('validates file type with extension', async () => {
      const user = userEvent.setup({ delay: null })

      render(<FileUpload value={[]} onChange={mockOnChange} accept='.pdf' />)

      const file = new File(['content'], 'test.txt', { type: 'text/plain' })
      const input = screen.getByLabelText('File upload input')

      await user.upload(input, file)

      await waitFor(() => {
        expect(
          screen.getByText(/Tipo de arquivo não aceito/)
        ).toBeInTheDocument()
      })
    })

    it('validates file type with wildcard', async () => {
      const user = userEvent.setup({ delay: null })

      render(<FileUpload value={[]} onChange={mockOnChange} accept='image/*' />)

      const file = new File(['content'], 'test.txt', { type: 'text/plain' })
      const input = screen.getByLabelText('File upload input')

      await user.upload(input, file)

      await waitFor(() => {
        expect(
          screen.getByText(/Tipo de arquivo não aceito/)
        ).toBeInTheDocument()
      })
    })

    it('enforces max files limit', async () => {
      const user = userEvent.setup({ delay: null })

      render(
        <FileUpload value={[]} onChange={mockOnChange} maxFiles={1} multiple />
      )

      const file1 = new File(['content1'], 'test1.txt', { type: 'text/plain' })
      const file2 = new File(['content2'], 'test2.txt', { type: 'text/plain' })
      const input = screen.getByLabelText('File upload input')

      await user.upload(input, [file1, file2])

      await waitFor(() => {
        expect(
          screen.getByText(/Máximo 1 arquivo\(s\) permitido\(s\)/)
        ).toBeInTheDocument()
      })
    })
  })

  describe('File Preview', () => {
    it('shows file preview', async () => {
      const user = userEvent.setup({ delay: null })

      render(<FileUpload value={[]} onChange={mockOnChange} showPreview />)

      const file = new File(['content'], 'test.txt', { type: 'text/plain' })
      const input = screen.getByLabelText('File upload input')

      await user.upload(input, file)

      await waitFor(() => {
        expect(screen.getByText('test.txt')).toBeInTheDocument()
      })
    })

    it('hides preview when showPreview is false', async () => {
      const user = userEvent.setup({ delay: null })

      render(
        <FileUpload value={[]} onChange={mockOnChange} showPreview={false} />
      )

      const file = new File(['content'], 'test.txt', { type: 'text/plain' })
      const input = screen.getByLabelText('File upload input')

      await user.upload(input, file)

      await waitFor(() => {
        expect(screen.queryByText('test.txt')).not.toBeInTheDocument()
      })
    })

    it('removes file when clicking remove button', async () => {
      const user = userEvent.setup({ delay: null })

      render(<FileUpload value={[]} onChange={mockOnChange} showPreview />)

      const file = new File(['content'], 'test.txt', { type: 'text/plain' })
      const input = screen.getByLabelText('File upload input')

      await user.upload(input, file)

      await waitFor(() => {
        expect(screen.getByText('test.txt')).toBeInTheDocument()
      })

      const removeButtons = screen.getAllByRole('button')
      const removeButton = removeButtons.find(btn => {
        const svg = btn.querySelector('svg')
        return svg !== null
      })

      if (removeButton) {
        await user.click(removeButton)

        await waitFor(() => {
          expect(screen.queryByText('test.txt')).not.toBeInTheDocument()
        })
      }
    })
  })

  describe('Drag and Drop', () => {
    // Drop zone is the bordered container two levels above the helper text
    // (p -> div.text-center -> drop zone div)
    const getDropZone = () =>
      screen.getByText('Clique para enviar ou arraste e solte').parentElement!
        .parentElement!

    it('handles drag over event', async () => {
      render(<FileUpload value={[]} onChange={mockOnChange} />)

      const dropZone = getDropZone()

      fireEvent.dragOver(dropZone)

      await waitFor(() => {
        expect(dropZone).toHaveClass('border-primary')
        expect(screen.getByText('Solte os arquivos aqui')).toBeInTheDocument()
      })
    })

    it('handles drag leave event', async () => {
      render(<FileUpload value={[]} onChange={mockOnChange} />)

      const dropZone = getDropZone()

      fireEvent.dragOver(dropZone)

      await waitFor(() => {
        expect(dropZone).toHaveClass('border-primary')
      })

      fireEvent.dragLeave(dropZone)

      await waitFor(() => {
        expect(dropZone).not.toHaveClass('border-primary')
      })
    })
  })

  describe('Edge Cases', () => {
    it('handles empty file selection', async () => {
      const user = userEvent.setup({ delay: null })

      render(<FileUpload value={[]} onChange={mockOnChange} />)

      const input = screen.getByLabelText('File upload input')
      await user.upload(input, [])

      expect(mockOnChange).not.toHaveBeenCalled()
    })

    it('cancels the simulated upload when unmounted mid-upload', () => {
      vi.useFakeTimers()
      try {
        const { unmount } = render(<FileUpload value={[]} onChange={mockOnChange} />)
        fireEvent.change(screen.getByLabelText('File upload input'), {
          target: { files: [new File(['content'], 'test.txt', { type: 'text/plain' })] },
        })
        unmount()
        expect(vi.getTimerCount()).toBe(0)
      } finally {
        vi.useRealTimers()
      }
    })

    describe('replacing the existing file (maxFiles=1, uploadEndpoint)', () => {
      const existing = 'https://b.s3.amazonaws.com/docs/old.txt'
      const mockFetch = () =>
        vi.spyOn(globalThis, 'fetch').mockResolvedValue({
          ok: true,
          json: async () => ({ url: 'https://b.s3.amazonaws.com/docs/new.txt', key: 'docs/new.txt' }),
        } as Response)

      it('uploads the replacement and leaves the old file to the server', async () => {
        // The record still points at the old file until it is saved, and the
        // edit may be cancelled: only the server knows when to delete it
        const fetchSpy = mockFetch()
        const onUploadComplete = vi.fn()
        const user = userEvent.setup({ delay: null })
        render(<FileUpload value={existing} maxFiles={1} uploadEndpoint='/api/upload' onUploadComplete={onUploadComplete} />)
        await user.upload(screen.getByLabelText('File upload input'), new File(['ok'], 'new.txt', { type: 'text/plain' }))
        await waitFor(() => expect(onUploadComplete).toHaveBeenCalledWith({ url: 'https://b.s3.amazonaws.com/docs/new.txt', key: 'docs/new.txt' }))
        expect(fetchSpy).toHaveBeenCalledTimes(1)
        expect(fetchSpy).toHaveBeenCalledWith('/api/upload', expect.objectContaining({ method: 'POST' }))
      })

      it('keeps the old file when the replacement fails validation', async () => {
        const fetchSpy = mockFetch()
        const user = userEvent.setup({ delay: null })
        render(<FileUpload value={existing} maxFiles={1} maxSize={10} uploadEndpoint='/api/upload' />)
        await user.upload(
          screen.getByLabelText('File upload input'),
          new File(['a'.repeat(100)], 'large.txt', { type: 'text/plain' })
        )
        expect(await screen.findByText(/Arquivo muito grande/)).toBeInTheDocument()
        expect(fetchSpy).not.toHaveBeenCalled()
      })
    })
  })
})

describe('FileUpload default value stability', () => {
  it('renders without a value prop and without re-render loops', () => {
    let renders = 0
    const Probe = () => {
      renders++
      return <FileUpload onChange={vi.fn()} />
    }
    expect(() => render(<Probe />)).not.toThrow()
    expect(renders).toBeLessThan(5)
  })
})

describe('FileUpload direct-to-storage (presigned)', () => {
  const presigned = {
    createUpload: vi.fn(),
    completeUpload: vi.fn(),
    abortUpload: vi.fn(),
    onComplete: vi.fn(),
  }
  let options: UploadMultipartOptions
  let settle: { resolve: (r: unknown) => void; reject: (e: unknown) => void }

  beforeEach(() => {
    presigned.onComplete.mockClear()
    mockedUploadMultipart.mockReset()
    mockedUploadMultipart.mockImplementation(
      (_file, _adapter, opts) =>
        new Promise((resolve, reject) => {
          options = opts ?? {}
          settle = { resolve, reject }
        })
    )
  })

  afterEach(() => vi.restoreAllMocks())

  const video = new File(['0123456789'], 'video.mp4', { type: 'video/mp4' })
  const pick = (file: File = video) =>
    fireEvent.change(screen.getByLabelText('File upload input'), { target: { files: [file] } })

  it('uploads through the adapter instead of the endpoint, and reports the result', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    render(<FileUpload presigned={presigned} uploadEndpoint='/api/upload' />)
    pick()

    expect(mockedUploadMultipart).toHaveBeenCalledWith(
      video,
      presigned,
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    )
    expect(fetchSpy).not.toHaveBeenCalled()

    await act(async () => settle.resolve({ key: 'videos/video.mp4' }))
    expect(screen.getByText('Enviado')).toBeInTheDocument()
    expect(presigned.onComplete).toHaveBeenCalledWith({ key: 'videos/video.mp4' }, video)
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('moves the progress bar as bytes go, at most ~10 updates per second', () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(10_000)
    render(<FileUpload presigned={presigned} />)
    pick()

    act(() => options.onProgress?.(25, 100))
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25')

    act(() => options.onProgress?.(50, 100)) // same instant: throttled
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25')

    now.mockReturnValue(10_100)
    act(() => options.onProgress?.(60, 100))
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '60')
  })

  it('shows an error when the upload fails', async () => {
    render(<FileUpload presigned={presigned} />)
    pick()
    await act(async () => settle.reject(new Error('HTTP 403')))
    expect(screen.getByText('Erro ao fazer upload do arquivo')).toBeInTheDocument()
    expect(presigned.onComplete).not.toHaveBeenCalled()
  })

  it('explains the bucket CORS when the ETag cannot be read', async () => {
    render(<FileUpload presigned={presigned} />)
    pick()
    await act(async () => settle.reject(new MissingETagError()))
    expect(screen.getByText(/ETag/)).toBeInTheDocument()
  })

  it('does not upload a file that fails validation', () => {
    render(<FileUpload presigned={presigned} maxSize={5} />)
    pick()
    expect(mockedUploadMultipart).not.toHaveBeenCalled()
    expect(screen.getByText(/Arquivo muito grande/)).toBeInTheDocument()
  })

  it('aborts the upload when the file is removed', async () => {
    render(<FileUpload presigned={presigned} />)
    pick()
    const signal = options.signal!
    expect(signal.aborted).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Remover arquivo' }))
    expect(signal.aborted).toBe(true)
    await act(async () => settle.reject(new DOMException('aborted', 'AbortError')))
    expect(screen.queryByText('Erro ao fazer upload do arquivo')).not.toBeInTheDocument()
  })

  it('aborts the upload on unmount', () => {
    const { unmount } = render(<FileUpload presigned={presigned} />)
    pick()
    unmount()
    expect(options.signal!.aborted).toBe(true)
  })
})
