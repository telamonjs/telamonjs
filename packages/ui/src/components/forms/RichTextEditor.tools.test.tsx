/** Placeholder, images of the app, the address box and what the app inserts */
import { createRef, useState } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { Editor } from '@tiptap/core'
import { toast } from 'sonner'
import { withAppMessages } from '../../test/intl'
import { RichTextEditor, type RichTextEditorHandle, type RichTextEditorProps } from './RichTextEditor'
import { RichTextEditorLazy } from './RichTextEditorLazy'

vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('../../ui/label')
vi.unmock('../../ui/popover')
vi.unmock('@radix-ui/react-slot')
vi.unmock('@radix-ui/react-popover')

expect.extend(axeMatchers)

const noRects = () => Object.assign([], { item: () => null }) as unknown as DOMRectList
beforeAll(() => {
  Range.prototype.getClientRects ??= noRects
  Range.prototype.getBoundingClientRect ??= () => new DOMRect()
})
beforeEach(() => {
  vi.spyOn(toast, 'error').mockImplementation(() => '')
})
afterEach(() => vi.restoreAllMocks())

const English = withAppMessages({})
let html = ''
const ref = createRef<RichTextEditorHandle>()
function Host({ value = '', ...props }: RichTextEditorProps) {
  const [content, setContent] = useState(value)
  return (
    <English>
      <RichTextEditor ref={ref} value={content} onChange={next => { html = next; setContent(next) }} {...props} />
    </English>
  )
}
const show = async (props: RichTextEditorProps = {}) => {
  html = ''
  const view = render(<Host {...props} />)
  return { ...view, area: await screen.findByRole('textbox') }
}
const image = (name = 'one.png', type = 'image/png', size = 3) => new File(['x'.repeat(size)], name, { type })
/** An upload that ends when the test says */
const later = () => {
  const ends: Record<string, { done: (url: string) => void; fail: (error: Error) => void }> = {}
  const onUploadImage = vi.fn((file: File) => new Promise<string>((done, fail) => void (ends[file.name] = { done, fail })))
  return { ends, onUploadImage }
}
const paste = (area: HTMLElement, files: File[], text: Record<string, string> = {}) =>
  fireEvent.paste(area, { clipboardData: { files, types: ['Files'], getData: (type: string) => text[type] ?? '' } })
const sources = () => [...document.querySelectorAll('.ProseMirror img:not(.ProseMirror-separator)')].map(img => img.getAttribute('src'))

describe('the placeholder', () => {
  it('has a style that draws it, and the text of the language', async () => {
    const { area } = await show()
    const empty = area.querySelector('.is-editor-empty')!
    expect(empty).toHaveAttribute('data-placeholder', 'Type the content...')
    // jsdom draws no ::before: the class that does is on the box around the text
    expect(area.closest('[class*="content-[attr(data-placeholder)]"]')).not.toBeNull()
  })
})

describe('images with onUploadImage', () => {
  it('pastes at the cursor: says that it sends, keeps the text free, then the image shows', async () => {
    const { ends, onUploadImage } = later()
    const { area } = await show({ value: '<p>before</p>', onUploadImage })
    paste(area, [image()])
    expect(onUploadImage).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('status')).toHaveTextContent('Uploading 1 image')
    // Nothing of the wait reaches the value
    act(() => ref.current!.insertText('typed '))
    expect(html).toBe('<p>typed before</p>')

    await act(async () => ends['one.png'].done('https://files.acme.com/one.png'))
    expect(sources()).toEqual(['https://files.acme.com/one.png'])
    expect(html).toContain('<img src="https://files.acme.com/one.png"')
    expect(screen.getByRole('status')).toBeEmptyDOMElement()
    expect(area.querySelector('[data-uploading]')).toBeNull()
  })

  it('several at once keep their order, whichever ends first', async () => {
    const { ends, onUploadImage } = later()
    const { area } = await show({ onUploadImage })
    paste(area, [image('one.png'), image('two.png')])
    expect(screen.getByRole('status')).toHaveTextContent('Uploading 2 images')
    await act(async () => ends['two.png'].done('/two.png'))
    await act(async () => ends['one.png'].done('/one.png'))
    expect(sources()).toEqual(['/one.png', '/two.png'])
  })

  it('one that fails is told by its name, and the others stay', async () => {
    const { ends, onUploadImage } = later()
    const { area } = await show({ onUploadImage })
    paste(area, [image('one.png'), image('two.png')])
    await act(async () => ends['one.png'].fail(new Error('offline')))
    await act(async () => ends['two.png'].done('/two.png'))
    expect(sources()).toEqual(['/two.png'])
    expect(toast.error).toHaveBeenCalledExactlyOnceWith('Could not upload one.png', { description: 'offline' })
    expect(area.querySelector('[data-uploading]')).toBeNull()
  })

  it('refuses by accept and maxSize, as FileUpload', async () => {
    const onUploadImage = vi.fn(async () => '/x.png')
    const { area } = await show({ onUploadImage, accept: 'image/png', maxSize: 2 })
    paste(area, [image('one.gif', 'image/gif', 1), image('big.png')])
    expect(onUploadImage).not.toHaveBeenCalled()
    expect(vi.mocked(toast.error).mock.calls.map(([title, more]) => [title, more?.description])).toEqual([
      ['Could not upload one.gif', 'File type not accepted. Extensions: PNG'],
      ['Could not upload big.png', 'File too large. Limit: 2 B'],
    ])
  })

  it('a paste with text (a spreadsheet, a document) stays text, though it brings a picture of itself', async () => {
    const onUploadImage = vi.fn(async () => '/x.png')
    const { area } = await show({ onUploadImage })
    paste(area, [image()], { 'text/html': '<p>cells</p>' })
    expect(onUploadImage).not.toHaveBeenCalled()
    paste(area, [image()], { 'text/html': '<img src="https://acme.com/a.png">' })
    expect(onUploadImage).toHaveBeenCalledTimes(1)
  })

  it('drops where the pointer is', async () => {
    const onUploadImage = vi.fn(async () => '/x.png')
    const { area } = await show({ value: '<p>one</p><p>two</p>', onUploadImage })
    const [first] = area.querySelectorAll('p')
    const doc = document as unknown as Record<string, unknown>
    doc.elementFromPoint = () => first
    doc.caretPositionFromPoint = () => ({ offsetNode: first.firstChild, offset: 3 })
    await act(async () => {
      fireEvent.drop(area, { clientX: 1, clientY: 1, dataTransfer: { files: [image()], types: ['Files'], getData: () => '' } })
    })
    delete doc.elementFromPoint
    delete doc.caretPositionFromPoint
    expect(html).toBe('<p>one</p><img src="/x.png"><p>two</p>')
  })

  it('the button of the toolbar opens the files', async () => {
    const onUploadImage = vi.fn(async () => '/x.png')
    const { container } = await show({ onUploadImage })
    const input = container.querySelector<HTMLInputElement>('input[type=file]')!
    expect(input).toHaveAttribute('accept', 'image/*')
    expect(input.multiple).toBe(true)
    const open = vi.spyOn(input, 'click')
    await userEvent.click(screen.getByRole('button', { name: 'Insert image' }))
    expect(open).toHaveBeenCalled()
    await userEvent.upload(input, [image()])
    await waitFor(() => expect(sources()).toEqual(['/x.png']))
  })

  it('a blob: address of the app stays, and only on an image', async () => {
    const { area } = await show({ value: '<p>a</p>', onUploadImage: async () => 'blob:https://acme.com/1' })
    await act(async () => void paste(area, [image()]))
    expect(sources()).toEqual(['blob:https://acme.com/1'])
    expect(html).toContain('src="blob:https://acme.com/1"')
  })

  it('without it, a pasted image is not taken', async () => {
    const { area } = await show()
    paste(area, [image()])
    expect(sources()).toEqual([])
  })

  it('without it, the button asks for the address', async () => {
    const { container } = await show()
    expect(container.querySelector('input[type=file]')).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Insert image' }))
    await userEvent.type(await screen.findByLabelText('Address of the image'), 'https://acme.com/a.png{Enter}')
    expect(sources()).toEqual(['https://acme.com/a.png'])
  })
})

describe('the address of a link', () => {
  const open = () => userEvent.click(screen.getByRole('button', { name: 'Insert link' }))
  const address = () => screen.findByLabelText('Address of the link')

  it('is asked in the page, never by the browser, and Enter does not submit the form around', async () => {
    const prompt = vi.spyOn(window, 'prompt').mockReturnValue(null)
    const submit = vi.fn((e: React.FormEvent) => e.preventDefault())
    render(<form onSubmit={submit}><Host /></form>)
    await screen.findByRole('textbox')
    await open()
    await userEvent.type(await address(), 'acme.com/help{Enter}')
    // With nothing selected the address is the text
    expect(html).toContain('href="https://acme.com/help"')
    expect(html).toContain('>acme.com/help</a>')
    expect(prompt).not.toHaveBeenCalled()
    expect(submit).not.toHaveBeenCalled()
    await waitFor(() => expect(screen.queryByLabelText('Address of the link')).toBeNull())
  })

  it('changes the whole link under the cursor, and removes it', async () => {
    const { area } = await show({ value: '<p><a href="https://acme.com">Acme</a> Ltd</p>' })
    act(() => void (area as HTMLElement & { editor: Editor }).editor.commands.setTextSelection(3))
    await open()
    expect(await address()).toHaveValue('https://acme.com')
    await userEvent.clear(await address())
    await userEvent.type(await address(), 'https://acme.org')
    await userEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect(html).toMatch(/<a[^>]* href="https:\/\/acme\.org"[^>]*>Acme<\/a> Ltd/)
    await waitFor(() => expect(area).toHaveFocus())
    await open()
    await userEvent.click(await screen.findByRole('button', { name: 'Remove link' }))
    expect(html).toBe('<p>Acme Ltd</p>')
  })

  it('refuses an address that runs code, and says it', async () => {
    await show()
    await open()
    expect(screen.queryByRole('button', { name: 'Remove link' })).toBeNull()
    await userEvent.type(await address(), 'javascript:alert(1){Enter}')
    expect(await address()).toHaveAccessibleDescription('This address is not accepted')
    expect(await address()).toBeInvalid()
    expect(html).toBe('')
  })

  it('has no accessibility violation', async () => {
    const { container } = await show()
    await open()
    await address()
    expect(await axe(container)).toHaveNoViolations()
    expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations()
  })
})

describe('what the app inserts', () => {
  it('insertText puts the text as it is, at the cursor', async () => {
    await show({ value: '<p>Dear</p>' })
    act(() => ref.current!.insertText('{{customer}} <b>'))
    expect(html).toBe('<p>{{customer}} &lt;b&gt;Dear</p>')
  })

  it('insertText keeps the lines', async () => {
    await show()
    act(() => ref.current!.insertText('one\ntwo'))
    expect(html).toBe('<p>one<br>two</p>')
  })

  it('insertHtml puts formatted text, sanitized as the value is', async () => {
    await show()
    act(() => ref.current!.insertHtml('<p><strong>Hi</strong><img src="x" onerror="alert(1)"></p>'))
    expect(html).toContain('<strong>Hi</strong>')
    expect(html).not.toContain('onerror')
  })

  it('works through the lazy editor too', async () => {
    const lazy = createRef<RichTextEditorHandle>()
    const onChange = vi.fn()
    render(<RichTextEditorLazy ref={lazy} onChange={onChange} />)
    await screen.findByRole('textbox')
    act(() => lazy.current!.insertText('x'))
    expect(onChange).toHaveBeenCalledWith('<p>x</p>')
  })
})
