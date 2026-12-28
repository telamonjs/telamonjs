import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { render, screen, waitFor, fireEvent } from '../../test/test-utils'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import { FileUpload } from './FileUpload'
import { msg } from '../../i18n/msg'
import { uploadMultipart, MissingETagError, type UploadMultipartOptions } from './multipart-upload'

expect.extend(axeMatchers)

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

  describe('showPreview={false}', () => {
    it('shows a refused file with its error and its X, and not the others', () => {
      render(<FileUpload showPreview={false} accept='.pdf' maxFiles={2} onChange={mockOnChange} />)
      const fine = new File(['x'], 'fine.pdf', { type: 'application/pdf' })
      fireEvent.change(screen.getByLabelText('Selecionar arquivo'), {
        target: { files: [fine, new File(['x'], 'wrong.txt', { type: 'text/plain' })] },
      })
      expect(screen.getByText('Tipo de arquivo não aceito. Extensões: PDF')).toBeInTheDocument()
      expect(screen.getByText('wrong.txt')).toBeInTheDocument()
      expect(screen.queryByText('fine.pdf')).not.toBeInTheDocument()

      fireEvent.click(screen.getByLabelText('Remover arquivo'))
      expect(screen.queryByText('wrong.txt')).not.toBeInTheDocument()
      expect(screen.getByText('Nenhum arquivo selecionado')).toBeInTheDocument()
      expect(mockOnChange).toHaveBeenLastCalledWith([fine])
    })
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

      expect(screen.getByText(/Extensões: imagens/)).toBeInTheDocument()
    })

    it('writes MIME types as the extensions people know, once each', () => {
      render(
        <FileUpload
          accept='application/pdf, .pdf,image/jpeg,image/svg+xml,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.docx,video/*'
        />
      )

      expect(screen.getByText(/Extensões: PDF, JPG, SVG, XLSX, DOCX, vídeos/)).toBeInTheDocument()
    })

    it('*/* is any type, and the rejection names the readable types too', () => {
      const { rerender } = render(<FileUpload accept='*/*' />)
      expect(screen.getByText(/Qualquer tipo de arquivo/)).toBeInTheDocument()
      fireEvent.change(screen.getByLabelText('Selecionar arquivo'), {
        target: { files: [new File(['x'], 'a.txt', { type: 'text/plain' })] },
      })
      expect(screen.queryByText(/Tipo de arquivo não aceito/)).toBeNull()

      rerender(<FileUpload accept='application/pdf' />)
      fireEvent.change(screen.getByLabelText('Selecionar arquivo'), {
        target: { files: [new File(['x'], 'b.txt', { type: 'text/plain' })] },
      })
      expect(screen.getByText('Tipo de arquivo não aceito. Extensões: PDF')).toBeInTheDocument()
    })

    it.each([Number.MAX_SAFE_INTEGER, Infinity, 0])('a maxSize that is no real limit (%s) shows no limit', maxSize => {
      const { container } = render(<FileUpload maxSize={maxSize} />)
      expect(screen.queryByText(/Limite/)).toBeNull()
      expect(container.textContent).not.toMatch(/arquivo0/)
    })

    it('shows a limit of gigabytes in GB', () => {
      render(<FileUpload maxSize={5 * 1024 ** 3} />)
      expect(screen.getByText(/Limite: 5\.0 GB/)).toBeInTheDocument()
    })

    it('hint replaces the helper text, false hides it', () => {
      const { rerender } = render(<FileUpload accept='.pdf' hint='One signed PDF' />)
      expect(screen.getByText('One signed PDF')).toBeInTheDocument()
      expect(screen.queryByText(/Extensões|Limite|Máx/)).toBeNull()
      rerender(<FileUpload accept='.pdf' hint={false} />)
      expect(screen.queryByText(/One signed PDF|Extensões|Limite|Máx/)).toBeNull()
      rerender(<FileUpload accept='.pdf' hint={msg('telamonjs.form.singleFileOnly')} />)
      expect(screen.getByText('Apenas 1 arquivo')).toBeInTheDocument()
    })

    it('shows the whole name of a file on hover, and puts the files under a narrow drop zone', () => {
      const name = 'monthly-statement-december-final.pdf'
      render(<FileUpload value={[new File(['x'], name, { type: 'application/pdf' })]} />)
      expect(screen.getByText(name)).toHaveAttribute('title', name)
      // columns by the room there is, not by the screen: never two that do not fit
      expect(screen.getByText(name).closest('.grid')).toHaveClass('grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))]')
    })

    it('the helper text wraps inside a narrow drop zone', () => {
      render(<FileUpload accept='.pdf' />)
      const line = screen.getByText(/Extensões/)
      expect(line).toHaveClass('break-words')
      expect(line.parentElement).toHaveClass('w-full')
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
      const input = screen.getByLabelText('Selecionar arquivo')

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
      const input = screen.getByLabelText('Selecionar arquivo')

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
      const input = screen.getByLabelText('Selecionar arquivo')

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
      const input = screen.getByLabelText('Selecionar arquivo')

      await user.upload(input, largeFile)

      await waitFor(() => {
        expect(screen.getByText(/Arquivo muito grande/)).toBeInTheDocument()
      })
    })

    it('validates file type with extension', async () => {
      const user = userEvent.setup({ delay: null })

      render(<FileUpload value={[]} onChange={mockOnChange} accept='.pdf' />)

      const file = new File(['content'], 'test.txt', { type: 'text/plain' })
      const input = screen.getByLabelText('Selecionar arquivo')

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
      const input = screen.getByLabelText('Selecionar arquivo')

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
      const input = screen.getByLabelText('Selecionar arquivo')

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
      const input = screen.getByLabelText('Selecionar arquivo')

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
      const input = screen.getByLabelText('Selecionar arquivo')

      await user.upload(input, file)

      await waitFor(() => {
        expect(screen.queryByText('test.txt')).not.toBeInTheDocument()
      })
    })

    it('removes file when clicking remove button', async () => {
      const user = userEvent.setup({ delay: null })

      render(<FileUpload value={[]} onChange={mockOnChange} showPreview />)

      const file = new File(['content'], 'test.txt', { type: 'text/plain' })
      const input = screen.getByLabelText('Selecionar arquivo')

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

      const input = screen.getByLabelText('Selecionar arquivo')
      await user.upload(input, [])

      expect(mockOnChange).not.toHaveBeenCalled()
    })

    it('without an endpoint a picked file is selected, never uploaded', () => {
      vi.useFakeTimers()
      try {
        render(<FileUpload onChange={mockOnChange} />)
        const file = new File(['content'], 'test.txt', { type: 'text/plain' })
        fireEvent.change(screen.getByLabelText('Selecionar arquivo'), { target: { files: [file] } })
        act(() => void vi.advanceTimersByTime(5000))
        expect(screen.getByText('Selecionado, ainda não enviado')).toBeInTheDocument()
        expect(screen.queryByText('Enviado')).toBeNull()
        expect(screen.queryByRole('progressbar')).toBeNull()
        expect(file).not.toHaveProperty('uploaded')
        // the form gets the file at once, as before
        expect(mockOnChange).toHaveBeenCalledTimes(1)
        expect(mockOnChange).toHaveBeenCalledWith([file])
      } finally {
        vi.useRealTimers()
      }
    })

    it('a rejected file is not selected', () => {
      render(<FileUpload onChange={mockOnChange} maxSize={2} />)
      fireEvent.change(screen.getByLabelText('Selecionar arquivo'), {
        target: { files: [new File(['content'], 'test.txt', { type: 'text/plain' })] },
      })
      expect(screen.getByText(/Arquivo muito grande/)).toBeInTheDocument()
      expect(screen.queryByText('Selecionado, ainda não enviado')).toBeNull()
      expect(mockOnChange).toHaveBeenCalledWith([])
    })

    it('with an endpoint the file goes from uploading to uploaded, never "selected"', async () => {
      let respond: (r: Response) => void = () => {}
      vi.spyOn(globalThis, 'fetch').mockReturnValue(new Promise(resolve => (respond = resolve)))
      render(<FileUpload uploadEndpoint='/api/upload' />)
      fireEvent.change(screen.getByLabelText('Selecionar arquivo'), {
        target: { files: [new File(['content'], 'test.txt', { type: 'text/plain' })] },
      })
      expect(screen.getByRole('progressbar')).toBeInTheDocument()
      expect(screen.queryByText('Selecionado, ainda não enviado')).toBeNull()
      respond({ ok: true, json: async () => ({ url: 'https://b/x', key: 'x' }) } as Response)
      expect(await screen.findByText('Enviado')).toBeInTheDocument()
      expect(screen.queryByText('Selecionado, ainda não enviado')).toBeNull()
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
        await user.upload(screen.getByLabelText('Selecionar arquivo'), new File(['ok'], 'new.txt', { type: 'text/plain' }))
        await waitFor(() => expect(onUploadComplete).toHaveBeenCalledWith({ url: 'https://b.s3.amazonaws.com/docs/new.txt', key: 'docs/new.txt' }))
        expect(fetchSpy).toHaveBeenCalledTimes(1)
        expect(fetchSpy).toHaveBeenCalledWith('/api/upload', expect.objectContaining({ method: 'POST' }))
      })

      it('keeps the old file when the replacement fails validation', async () => {
        const fetchSpy = mockFetch()
        const user = userEvent.setup({ delay: null })
        render(<FileUpload value={existing} maxFiles={1} maxSize={10} uploadEndpoint='/api/upload' />)
        await user.upload(
          screen.getByLabelText('Selecionar arquivo'),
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
    fireEvent.change(screen.getByLabelText('Selecionar arquivo'), { target: { files: [file] } })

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

it('FileUpload has no axe violations with a selected file', async () => {
  const { container } = render(<FileUpload accept='.pdf' />)
  fireEvent.change(screen.getByLabelText('Selecionar arquivo'), {
    target: { files: [new File(['x'], 'a.pdf', { type: 'application/pdf' })] },
  })
  expect(screen.getByText('Selecionado, ainda não enviado')).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
})
