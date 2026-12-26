/**
 * The toolbar shows what is at the cursor, wherever it goes.
 */
import { act, render, screen, waitFor } from '@testing-library/react'
import type { Editor } from '@tiptap/react'
import { describe, expect, it, vi } from 'vitest'
import { RichTextEditor } from './RichTextEditor'

vi.unmock('../../ui/button')
vi.unmock('../../ui/popover')
vi.unmock('@radix-ui/react-slot')
vi.unmock('@radix-ui/react-popover')

const editorOf = async () => {
  const el = await screen.findByRole('textbox')
  return (el as HTMLElement & { editor: Editor }).editor
}
const button = (name: string) => screen.getByRole('button', { name })

describe('RichTextEditor toolbar', () => {
  it('lights the formats of the text under the cursor', async () => {
    render(<RichTextEditor value='<p>plain <strong>bold</strong></p><h2>Title</h2>' />)
    const editor = await editorOf()
    expect(button('Negrito')).toHaveAttribute('aria-pressed', 'false')
    act(() => void editor.commands.setTextSelection(9))
    await waitFor(() => expect(button('Negrito')).toHaveAttribute('aria-pressed', 'true'))
    act(() => void editor.commands.setTextSelection(15))
    await waitFor(() => expect(button('Negrito')).toHaveAttribute('aria-pressed', 'false'))
    expect(button('Título 2')).toHaveAttribute('aria-pressed', 'true')
  })

  it('undo waits for something to undo', async () => {
    render(<RichTextEditor value='<p>text</p>' />)
    const editor = await editorOf()
    expect(button('Desfazer')).toBeDisabled()
    act(() => void editor.commands.insertContent('more'))
    await waitFor(() => expect(button('Desfazer')).toBeEnabled())
  })
})
