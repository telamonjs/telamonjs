/**
 * RichTextEditor Component
 *
 * Rich text editor built with TipTap for WYSIWYG editing.
 * Supports markdown-like formatting, links, images, and tables.
 *
 * @example
 * <RichTextEditor
 *   value={content}
 *   onChange={(html) => setContent(html)}
 *   placeholder="Write something amazing..."
 * />
 */

'use client'

import React, { useEffect, useId, useImperativeHandle, useRef, useState } from 'react'
import { useEditor, useEditorState, EditorContent, Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link, { isAllowedUri } from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import { Table } from '@tiptap/extension-table'
import { TableRow } from '@tiptap/extension-table-row'
import { TableCell } from '@tiptap/extension-table-cell'
import { TableHeader } from '@tiptap/extension-table-header'
import Placeholder from '@tiptap/extension-placeholder'
import {
  Bold,
  Italic,
  Strikethrough,
  Code,
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Undo,
  Redo,
  Link as LinkIcon,
  Image as ImageIcon,
  Table as TableIcon,
  Minus,
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { Label } from '../../ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '../../ui/popover'
import { Separator } from '../../ui/separator'
import { cn } from '../../utils'
import { sanitizeRichText } from '../../utils/sanitize-html'
import { useTelamonjsT } from '../../i18n/use-t'
import { fileProblem } from './file-rules'
import { UploadPlaces, insertUploads } from './rich-text-uploads'

export interface RichTextEditorProps {
  /** Current HTML content */
  value?: string
  /** Callback when content changes */
  onChange?: (html: string) => void
  /** Shown while the editor is empty. Default: a localized "Type the content..." */
  placeholder?: string
  /** Disable editing */
  disabled?: boolean
  /** Minimum height in pixels */
  minHeight?: number
  /** Show toolbar */
  showToolbar?: boolean
  /** Class name for container */
  className?: string
  /** Images: a button in the toolbar, that asks for an address or, with `onUploadImage`, for files */
  enableImages?: boolean
  /**
   * Uploads an image and resolves to its address (a `blob:` one too, for an app that uploads when it
   * saves). With it the button opens the files, and images can be pasted and dropped. Meanwhile the
   * editor stays free, and a rejection is told in a toast. Without it, the button asks for an address.
   */
  onUploadImage?: (file: File) => Promise<string>
  /** With `onUploadImage`: the images it takes, as in `FileUpload`. Default: `image/*` */
  accept?: string
  /** With `onUploadImage`: the largest image, in bytes, as in `FileUpload`. Default: 10 MB */
  maxSize?: number
  /** Enable table support */
  enableTables?: boolean
  /**
   * Sanitize the incoming `value` HTML before it reaches the editor (strips
   * `<script>` and event-handler attributes). Defaults to `true`. Set to
   * `false` only when the HTML source is fully trusted.
   */
  sanitize?: boolean
  /** Accessible name of the editable region. Falls back to a localized "Text editor". */
  'aria-label'?: string
  /** Id(s) of the element(s) labelling the editable region (takes precedence over aria-label for AT). */
  'aria-labelledby'?: string
  /** Id(s) of what describes the control: a help text, an error */
  'aria-describedby'?: string
}

/** What an app does to the text from outside the editor (`ref`), at the cursor. */
export interface RichTextEditorHandle {
  /** Puts the text as it is: `<` is a `<`, and a line break a line break */
  insertText: (text: string) => void
  /** Puts formatted text, sanitized like `value` */
  insertHtml: (html: string) => void
}

interface ToolbarButtonProps extends Omit<React.ComponentPropsWithoutRef<typeof Button>, 'title'> {
  icon: React.ReactNode
  title: string
  /** For a button that is on or off */
  isActive?: boolean
}

const ToolbarButton = React.forwardRef<HTMLButtonElement, ToolbarButtonProps>(function ToolbarButton(
  { icon, title, isActive, ...props },
  ref
) {
  return (
    <Button
      {...props}
      ref={ref}
      type='button'
      variant={isActive ? 'default' : 'ghost'}
      size='sm'
      title={title}
      aria-label={title}
      aria-pressed={isActive}
      className='h-8 w-8 p-0'
    >
      {icon}
    </Button>
  )
})

/** `acme.com` is a page of Acme, not of this app; an e-mail opens a message. */
const withScheme = (address: string) => {
  if (/^([a-z][a-z\d+.-]*:|[/#?.])/i.test(address)) return address
  return /^[^\s/@]+@[^\s/@]+$/.test(address) ? `mailto:${address}` : `https://${address}`
}

interface AskAddressProps extends Pick<ToolbarButtonProps, 'icon' | 'title' | 'isActive'> {
  editor: Editor
  label: string
  /** The address there is under the cursor */
  current?: () => string
  onApply: (address: string) => void
  onRemove?: () => void
}

/** A button of the toolbar that asks for an address */
function AskAddress({ editor, label, current, onApply, onRemove, ...button }: AskAddressProps) {
  const t = useTelamonjsT()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [found, setFound] = useState('')
  const [address, setAddress] = useState('')
  const [refused, setRefused] = useState(false)

  const change = (next: boolean) => {
    if (next) {
      const now = current?.() ?? ''
      setFound(now)
      setAddress(now)
    }
    setRefused(false)
    setOpen(next)
  }
  const apply = () => {
    const url = withScheme(address.trim())
    if (!address.trim() || !isAllowedUri(url)) return setRefused(true)
    onApply(url)
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={change}>
      <PopoverTrigger asChild>
        <ToolbarButton {...button} />
      </PopoverTrigger>
      <PopoverContent
        align='start'
        collisionPadding={8}
        aria-label={button.title}
        className='w-80 max-w-[calc(100vw-2rem)] space-y-2'
        onCloseAutoFocus={e => {
          // Back to the text, where the next thing is typed
          e.preventDefault()
          if (!editor.isDestroyed) editor.commands.focus()
        }}
      >
        <Label htmlFor={id}>{label}</Label>
        <Input
          id={id}
          value={address}
          placeholder='https://'
          inputMode='url'
          autoComplete='off'
          aria-invalid={refused || undefined}
          aria-describedby={refused ? `${id}-error` : undefined}
          onChange={e => {
            setAddress(e.target.value)
            setRefused(false)
          }}
          onKeyDown={e => {
            if (e.key !== 'Enter') return
            e.preventDefault()
            apply()
          }}
        />
        {refused && (
          <p id={`${id}-error`} role='alert' className='text-sm text-red-700 dark:text-red-400'>
            {t('form.addressRefused')}
          </p>
        )}
        <div className='flex justify-end gap-2'>
          {onRemove && found && (
            <Button
              type='button'
              variant='outline'
              size='sm'
              data-testid='rich-text-remove-link'
              onClick={() => {
                onRemove()
                setOpen(false)
              }}
            >
              {t('form.removeLink')}
            </Button>
          )}
          <Button type='button' size='sm' data-testid='rich-text-apply-address' onClick={apply}>
            {t('common.apply')}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

interface ToolbarProps {
  editor: Editor
  enableImages?: boolean
  enableTables?: boolean
  accept: string
  /** With uploads: takes the files chosen */
  onFiles?: (files: File[]) => void
}

function Toolbar({
  editor,
  enableImages = true,
  enableTables = true,
  accept,
  onFiles,
}: ToolbarProps) {
  const t = useTelamonjsT()
  const filesRef = useRef<HTMLInputElement>(null)
  // Read at every key and move of the cursor, and drawn again only when one of them changes
  const is = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive('bold'),
      italic: editor.isActive('italic'),
      strike: editor.isActive('strike'),
      code: editor.isActive('code'),
      heading1: editor.isActive('heading', { level: 1 }),
      heading2: editor.isActive('heading', { level: 2 }),
      heading3: editor.isActive('heading', { level: 3 }),
      bulletList: editor.isActive('bulletList'),
      orderedList: editor.isActive('orderedList'),
      blockquote: editor.isActive('blockquote'),
      link: editor.isActive('link'),
      table: editor.isActive('table'),
      undoable: editor.can().undo(),
      redoable: editor.can().redo(),
    }),
  })

  const setLink = (href: string) => {
    const { empty } = editor.state.selection
    // With nothing to turn into a link, the address is the text
    if (empty && !editor.isActive('link')) {
      const text = href.replace(/^(https?:\/\/|mailto:)/, '')
      editor.commands.insertContent({ type: 'text', text, marks: [{ type: 'link', attrs: { href } }] })
    } else editor.chain().extendMarkRange('link').setLink({ href }).run()
  }

  const addTable = () => {
    editor
      .chain()
      .focus()
      .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
      .run()
  }

  return (
    <div className='flex flex-wrap items-center gap-1 border-b p-2'>
      {/* Text Formatting */}
      <ToolbarButton
        icon={<Bold className='h-4 w-4' />}
        title={t('form.toolbar.bold')}
        aria-label={t('form.toolbar.bold')}
        onClick={() => editor.chain().focus().toggleBold().run()}
        isActive={is.bold}
      />
      <ToolbarButton
        icon={<Italic className='h-4 w-4' />}
        title={t('form.toolbar.italic')}
        aria-label={t('form.toolbar.italic')}
        onClick={() => editor.chain().focus().toggleItalic().run()}
        isActive={is.italic}
      />
      <ToolbarButton
        icon={<Strikethrough className='h-4 w-4' />}
        title={t('form.toolbar.strikethrough')}
        aria-label={t('form.toolbar.strikethrough')}
        onClick={() => editor.chain().focus().toggleStrike().run()}
        isActive={is.strike}
      />
      <ToolbarButton
        icon={<Code className='h-4 w-4' />}
        title={t('form.toolbar.code')}
        aria-label={t('form.toolbar.code')}
        onClick={() => editor.chain().focus().toggleCode().run()}
        isActive={is.code}
      />

      <Separator orientation='vertical' className='mx-1 h-6' />

      {/* Headings */}
      <ToolbarButton
        icon={<Heading1 className='h-4 w-4' />}
        title={t('form.toolbar.heading1')}
        aria-label={t('form.toolbar.heading1')}
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        isActive={is.heading1}
      />
      <ToolbarButton
        icon={<Heading2 className='h-4 w-4' />}
        title={t('form.toolbar.heading2')}
        aria-label={t('form.toolbar.heading2')}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        isActive={is.heading2}
      />
      <ToolbarButton
        icon={<Heading3 className='h-4 w-4' />}
        title={t('form.toolbar.heading3')}
        aria-label={t('form.toolbar.heading3')}
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        isActive={is.heading3}
      />

      <Separator orientation='vertical' className='mx-1 h-6' />

      {/* Lists */}
      <ToolbarButton
        icon={<List className='h-4 w-4' />}
        title={t('form.toolbar.bulletList')}
        aria-label={t('form.toolbar.bulletList')}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        isActive={is.bulletList}
      />
      <ToolbarButton
        icon={<ListOrdered className='h-4 w-4' />}
        title={t('form.toolbar.orderedList')}
        aria-label={t('form.toolbar.orderedList')}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        isActive={is.orderedList}
      />
      <ToolbarButton
        icon={<Quote className='h-4 w-4' />}
        title={t('form.toolbar.quote')}
        aria-label={t('form.toolbar.quote')}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        isActive={is.blockquote}
      />

      <Separator orientation='vertical' className='mx-1 h-6' />

      {/* Special */}
      <AskAddress
        editor={editor}
        icon={<LinkIcon className='h-4 w-4' />}
        title={t('form.toolbar.insertLink')}
        label={t('form.linkAddress')}
        isActive={is.link}
        current={() => String(editor.getAttributes('link').href ?? '')}
        onApply={setLink}
        onRemove={() => editor.chain().extendMarkRange('link').unsetLink().run()}
      />

      {enableImages && !onFiles && (
        <AskAddress
          editor={editor}
          icon={<ImageIcon className='h-4 w-4' />}
          title={t('form.toolbar.insertImage')}
          label={t('form.imageAddress')}
          onApply={src => editor.commands.setImage({ src })}
        />
      )}
      {enableImages && onFiles && (
        <>
          <ToolbarButton
            icon={<ImageIcon className='h-4 w-4' />}
            title={t('form.toolbar.insertImage')}
            aria-label={t('form.toolbar.insertImage')}
            onClick={() => filesRef.current?.click()}
          />
          <input
            ref={filesRef}
            type='file'
            multiple
            hidden
            accept={accept}
            onChange={e => {
              onFiles([...(e.target.files ?? [])])
              // The same file again is a change too
              e.target.value = ''
            }}
          />
        </>
      )}

      {enableTables && (
        <ToolbarButton
          icon={<TableIcon className='h-4 w-4' />}
          title={t('form.toolbar.insertTable')}
          aria-label={t('form.toolbar.insertTable')}
          onClick={addTable}
          isActive={is.table}
        />
      )}

      <ToolbarButton
        icon={<Minus className='h-4 w-4' />}
        title={t('form.toolbar.insertHr')}
        aria-label={t('form.toolbar.insertHr')}
        onClick={() => editor.chain().focus().setHorizontalRule().run()}
      />

      <Separator orientation='vertical' className='mx-1 h-6' />

      {/* Undo/Redo */}
      <ToolbarButton
        icon={<Undo className='h-4 w-4' />}
        title={t('form.toolbar.undo')}
        aria-label={t('form.toolbar.undo')}
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!is.undoable}
      />
      <ToolbarButton
        icon={<Redo className='h-4 w-4' />}
        title={t('form.toolbar.redo')}
        aria-label={t('form.toolbar.redo')}
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!is.redoable}
      />
    </div>
  )
}

/** The images among `files`; none when they are only a picture of the text that comes with them */
const imagesOf = (data: DataTransfer | null, onlyFiles: boolean): File[] => {
  const html = onlyFiles ? '' : (data?.getData('text/html') ?? '')
  // A spreadsheet or a document pastes its text, and an image of it
  if (html && new DOMParser().parseFromString(html, 'text/html').body.textContent?.trim()) return []
  return [...(data?.files ?? [])].filter(file => file.type.startsWith('image/'))
}

// The extension marks the empty paragraph and leaves the drawing to the page
const PLACEHOLDER =
  '[&_.is-editor-empty:first-child]:before:pointer-events-none [&_.is-editor-empty:first-child]:before:float-left [&_.is-editor-empty:first-child]:before:h-0 [&_.is-editor-empty:first-child]:before:text-muted-foreground [&_.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]'

export const RichTextEditor = React.forwardRef<RichTextEditorHandle, RichTextEditorProps>(function RichTextEditor({
  value = '',
  onChange,
  placeholder,
  disabled = false,
  minHeight = 200,
  showToolbar = true,
  className,
  enableImages = true,
  enableTables = true,
  onUploadImage,
  accept = 'image/*',
  maxSize = 10 * 1024 * 1024,
  sanitize = true,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': describedBy,
}, ref) {
  const t = useTelamonjsT()
  const [uploading, setUploading] = useState(0)
  // Sanitize incoming HTML at the boundary unless the consumer opts out.
  const sanitizeValue = React.useCallback(
    (html: string) => (sanitize ? sanitizeRichText(html) : html),
    [sanitize]
  )

  const uploadFiles = async (target: Editor, files: File[], pos: number) => {
    if (!onUploadImage) return
    const failed = (file: File, why: unknown) =>
      toast.error(t('form.uploadImageError', { name: file.name }), {
        description: why instanceof Error ? why.message : typeof why === 'string' ? why : undefined,
      })
    const fine = files.filter(file => {
      const problem = fileProblem(file, { accept, maxSize }, t)
      if (problem) failed(file, problem)
      return !problem
    })
    if (fine.length === 0) return
    setUploading(count => count + fine.length)
    await insertUploads(target, fine, pos, {
      upload: onUploadImage,
      text: t('form.uploadingImages', { count: fine.length }),
      failed,
    })
    setUploading(count => count - fine.length)
  }
  const takesFiles = enableImages && !disabled && onUploadImage
  const take = (data: DataTransfer | null, pos: number | undefined, dropped: boolean) => {
    const images = takesFiles && editor ? imagesOf(data, dropped) : []
    if (!editor || images.length === 0 || pos === undefined) return false
    void uploadFiles(editor, images, pos)
    return true
  }

  const editor: Editor | null = useEditor({
    immediatelyRender: false,
    extensions: [
      // StarterKit 3 bundles Link; ours (configured below) replaces it —
      // registering both logs tiptap's duplicate-extension warning.
      StarterKit.configure({ link: false }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: 'text-primary underline',
        },
      }),
      ...(enableImages ? [Image, UploadPlaces] : []),
      ...(enableTables
        ? [
            Table.configure({
              resizable: true,
            }),
            TableRow,
            TableHeader,
            TableCell,
          ]
        : []),
      Placeholder.configure({
        placeholder: placeholder ?? t('form.richTextPlaceholder'),
      }),
    ],
    editorProps: {
      handlePaste: (view, event) => take(event.clipboardData, view.state.selection.to, false),
      handleDrop: (view, event, _slice, moved) =>
        !moved && take(event.dataTransfer, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos, true),
      attributes: {
        // `role` is set here because ProseMirror only applies its own default when
        // no custom attributes are given: adding the label alone left a bare
        // `contenteditable` div, and `aria-label` on a div with no role is a
        // prohibited attribute (axe `aria-prohibited-attr`) — one violation traded
        // for another. `aria-multiline` tells the reader it is a multi-line field.
        role: 'textbox',
        'aria-multiline': 'true',
        ...(ariaLabelledBy ? { 'aria-labelledby': ariaLabelledBy } : {}),
        ...(describedBy ? { 'aria-describedby': describedBy } : {}),
        ...(ariaLabel || !ariaLabelledBy
          ? { 'aria-label': ariaLabel ?? t('form.richTextEditor') }
          : {}),
      },
    },
    content: sanitizeValue(value),
    editable: !disabled,
    onUpdate: ({ editor }) => {
      const html = editor.getHTML()
      onChange?.(html)
    },
  })

  // Update editor content when value prop changes externally. No update event:
  // syncing the prop must not echo back through onChange (on mount the
  // editor's normalized HTML — '<p></p>' for '' — differs from the value and
  // the echo marked the form dirty before the user typed anything).
  useEffect(() => {
    if (editor) {
      const next = sanitizeValue(value)
      if (next !== editor.getHTML()) {
        editor.commands.setContent(next, { emitUpdate: false })
      }
    }
  }, [value, editor, sanitizeValue])

  // Update editable state
  useEffect(() => {
    if (editor) {
      // false: toggling editability is not a content change (tiptap emits
      // 'update' by default, which reached onChange and dirtied the form)
      editor.setEditable(!disabled, false)
    }
  }, [disabled, editor])

  useImperativeHandle(
    ref,
    () => ({
      insertText: text =>
        editor?.commands.insertContent(
          text.split('\n').flatMap((line, i) => [
            ...(i > 0 ? [{ type: 'hardBreak' }] : []),
            ...(line ? [{ type: 'text', text: line }] : []),
          ])
        ),
      insertHtml: html => editor?.commands.insertContent(sanitizeValue(html)),
    }),
    [editor, sanitizeValue]
  )

  if (!editor) {
    return null
  }

  return (
    <div
      className={cn(
        'rounded-md border border-input bg-background',
        disabled && 'opacity-50',
        className
      )}
    >
      {showToolbar && (
        <Toolbar
          editor={editor}
          enableImages={enableImages}
          enableTables={enableTables}
          accept={accept}
          onFiles={
            onUploadImage ? files => void uploadFiles(editor, files, editor.state.selection.to) : undefined
          }
        />
      )}

      <EditorContent
        editor={editor}
        className={cn('prose prose-sm max-md:prose-base max-w-none p-4 focus:outline-none dark:prose-invert', PLACEHOLDER)}
        style={{ minHeight }}
      />
      {onUploadImage && (
        <p role='status' className='sr-only'>
          {uploading > 0 && t('form.uploadingImages', { count: uploading })}
        </p>
      )}
    </div>
  )
})
