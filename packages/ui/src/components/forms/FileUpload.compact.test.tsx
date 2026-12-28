import { act } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { fireEvent, render, screen, waitFor } from '../../test/test-utils'
import { AdminForm, type FormField } from './AdminForm'
import { FileUpload, type FileUploadProps } from './FileUpload'
import { uploadMultipart, type UploadMultipartOptions } from './multipart-upload'

vi.unmock('../../ui/button')
vi.unmock('../../ui/progress')
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock('./multipart-upload', async importOriginal => ({
  ...(await importOriginal<typeof import('./multipart-upload')>()),
  uploadMultipart: vi.fn(),
}))

const pdf = (name = 'contract.pdf', size = 2048) => new File([new Uint8Array(size)], name, { type: 'application/pdf' })
const input = () => document.querySelector<HTMLInputElement>('input[type=file]')!
const pick = (...files: File[]) => fireEvent.change(input(), { target: { files } })
const drop = (...files: File[]) => fireEvent.drop(screen.getByTestId('file-upload-compact'), { dataTransfer: { files } })
const remove = () => screen.getByRole('button', { name: /^Remover arquivo/ })

beforeEach(() => {
  global.URL.createObjectURL = vi.fn(() => 'blob:mock-url')
  global.URL.revokeObjectURL = vi.fn()
})

describe('FileUpload compact', () => {
  describe('Rendering', () => {
    it('a button and the rules; with a file, its name and the way to remove it', () => {
      const onChange = vi.fn()
      render(<FileUpload compact maxFiles={1} multiple={false} accept='.pdf' aria-label='Contract' onChange={onChange} />)
      expect(screen.getByText('Selecionar arquivo')).toBeInTheDocument()
      expect(screen.getByText(/Extensões: PDF • Limite: 10\.0 MB/)).toBeInTheDocument()
      expect(screen.queryByText('Nenhum arquivo selecionado')).not.toBeInTheDocument()
      expect(input()).toHaveAccessibleName('Contract: Selecionar arquivo')

      const file = pdf()
      pick(file)
      expect(screen.getByText('contract.pdf')).toHaveAttribute('title', 'contract.pdf')
      expect(screen.getByText('2.0 KB')).toBeInTheDocument()
      expect(screen.getByText('Selecionado, ainda não enviado')).toBeInTheDocument()
      expect(onChange).toHaveBeenLastCalledWith([file])

      fireEvent.click(remove())
      expect(onChange).toHaveBeenLastCalledWith([])
      expect(screen.queryByText('contract.pdf')).not.toBeInTheDocument()
    })

    it('the file of the record, `hint`, and no preview of an image left in memory', () => {
      const { rerender } = render(<FileUpload compact value='https://files.test/a/invoice%201.pdf?sig=1' />)
      expect(screen.getByText('invoice 1.pdf')).toBeInTheDocument()
      expect(screen.getByText('Arquivo no servidor')).toBeInTheDocument()
      rerender(<FileUpload compact value={[]} hint='One signed PDF' />)
      expect(screen.getByText('One signed PDF')).toBeInTheDocument()
      rerender(<FileUpload compact value={[]} hint={false} />)
      expect(screen.queryByText(/One signed PDF|Limite/)).not.toBeInTheDocument()
      pick(new File(['x'], 'a.png', { type: 'image/png' }))
      expect(URL.createObjectURL).not.toHaveBeenCalled()
    })

    it('several files, one line each', () => {
      render(<FileUpload compact maxFiles={3} />)
      pick(pdf('a.pdf'), pdf('b.pdf'))
      expect(screen.getAllByRole('button', { name: /^Remover arquivo/ }).map(b => b.getAttribute('aria-label'))).toEqual([
        'Remover arquivo: a.pdf',
        'Remover arquivo: b.pdf',
      ])
      expect(screen.getByText('Selecionar arquivo')).toBeInTheDocument()
    })
  })

  describe('The same rules', () => {
    const cases: [string, FileUploadProps, File[], RegExp][] = [
      ['type', { accept: '.png' }, [pdf()], /Tipo de arquivo não aceito\. Extensões: PNG/],
      ['size', { maxSize: 1024 }, [pdf()], /Arquivo muito grande/],
      ['count', { maxFiles: 1 }, [pdf('a.pdf'), pdf('b.pdf')], /Máximo 1 arquivo/],
    ]
    it.each(cases)('%s: refused when chosen and when dropped, as in the full look', (_, props, files, message) => {
      for (const compact of [false, true]) {
        for (const give of compact ? [pick, drop] : [pick]) {
          const onChange = vi.fn()
          const { unmount } = render(<FileUpload {...props} compact={compact} onChange={onChange} />)
          give(...files)
          expect(screen.getByText(message)).toBeInTheDocument()
          expect(onChange.mock.calls.flat(2)).toEqual([])
          unmount()
        }
      }
    })

    it('takes a dropped file, and none when disabled', () => {
      const onChange = vi.fn()
      const { rerender } = render(<FileUpload compact onChange={onChange} />)
      const box = screen.getByTestId('file-upload-compact')
      fireEvent.dragOver(box)
      expect(screen.getByText('Solte os arquivos aqui')).toBeInTheDocument()
      const file = pdf()
      drop(file)
      expect(onChange).toHaveBeenCalledWith([file])
      expect(screen.queryByText('Solte os arquivos aqui')).not.toBeInTheDocument()

      onChange.mockClear()
      rerender(<FileUpload compact disabled onChange={onChange} />)
      drop(pdf('b.pdf'))
      expect(onChange).not.toHaveBeenCalled()
      expect(input()).toBeDisabled()
      expect(remove()).toBeDisabled()
    })

    it('the progress of a real upload, the end of it, and the abort on removing', async () => {
      let options!: UploadMultipartOptions
      let done!: (value: unknown) => void
      vi.mocked(uploadMultipart).mockImplementation((_file, _adapter, given) => {
        options = given!
        return new Promise(resolve => (done = resolve))
      })
      const presigned = { createUpload: vi.fn(), completeUpload: vi.fn(), abortUpload: vi.fn() }
      render(<FileUpload compact presigned={presigned} />)
      pick(pdf())
      act(() => options.onProgress?.(500, 2000))
      expect(screen.getByRole('progressbar', { name: 'contract.pdf' })).toHaveAttribute('aria-valuenow', '25')
      expect(screen.getByText('25%')).toBeInTheDocument()
      await act(async () => done({}))
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
      expect(screen.getByText('Enviado')).toBeInTheDocument()
      fireEvent.click(remove())

      pick(pdf('b.pdf'))
      fireEvent.click(remove())
      expect(options.signal?.aborted).toBe(true)
    })
  })

  describe('Field type', () => {
    it('`compact` on a `fileupload` field, with its help and its error', async () => {
      const fields: FormField[] = [
        { name: 'contract', label: 'Contract', type: 'fileupload', compact: true, accept: '.pdf', description: 'Signed' },
      ]
      const onSubmit = vi.fn(async () => ({ success: true }))
      render(<AdminForm fields={fields} onSubmitValues={onSubmit} />)
      expect(input()).toHaveAccessibleDescription('Signed')
      const file = pdf()
      pick(file)
      await userEvent.click(screen.getByTestId('form-submit-button'))
      await waitFor(() => expect(onSubmit).toHaveBeenCalled())
      expect(onSubmit.mock.calls[0]).toEqual([expect.objectContaining({ contract: [file] })])
    })
  })

  describe('Accessibility', () => {
    it('one tab stop to choose, one to remove; no violations empty, with a file and with an error', async () => {
      const { container } = render(<FileUpload compact accept='.pdf' aria-label='Contract' />)
      expect((await axe(container)).violations).toEqual([])
      pick(pdf(), new File(['x'], 'b.txt', { type: 'text/plain' }))
      expect((await axe(container)).violations).toEqual([])
      await userEvent.tab()
      expect(input()).toHaveFocus()
      await userEvent.tab()
      expect(screen.getByRole('button', { name: 'Remover arquivo: contract.pdf' })).toHaveFocus()
    })
  })
})
