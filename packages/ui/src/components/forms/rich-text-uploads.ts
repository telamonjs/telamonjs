/** Where the images on their way will go: drawn over the text, never in the value. */
import { Extension, type Editor } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

const places = new PluginKey<DecorationSet>('uploadPlaces')
type Change = { add: { id: object; pos: number; text: string } } | { remove: object }

const placeOf = (editor: Editor, id: object) =>
  places.getState(editor.state)?.find(undefined, undefined, spec => spec.id === id)[0]

export const UploadPlaces = Extension.create({
  name: 'uploadPlaces',
  addProseMirrorPlugins: () => [
    new Plugin<DecorationSet>({
      key: places,
      state: {
        init: () => DecorationSet.empty,
        apply(tr, before) {
          const set = before.map(tr.mapping, tr.doc)
          const change = tr.getMeta(places) as Change | undefined
          if (!change) return set
          if ('remove' in change) return set.remove(set.find(undefined, undefined, spec => spec.id === change.remove))
          const { id, pos, text } = change.add
          const draw = () => {
            const box = document.createElement('span')
            box.dataset.uploading = ''
            box.className = 'mx-1 inline-block animate-pulse rounded bg-muted px-2 text-muted-foreground'
            box.textContent = text
            return box
          }
          return set.add(tr.doc, [Decoration.widget(pos, draw, { id, side: 1 })])
        },
      },
      props: { decorations: state => places.getState(state) },
    }),
  ],
})

/**
 * Uploads `files` together and puts the images at `pos`, in their order, when all have ended. The
 * place follows what is typed meanwhile; with the text around it deleted, the images are not wanted.
 */
export async function insertUploads(
  editor: Editor,
  files: File[],
  pos: number,
  { upload, text, failed }: {
    upload: (file: File) => Promise<string>
    text: string
    failed: (file: File, error: unknown) => void
  }
): Promise<void> {
  const id = {}
  const change = (meta: Change) => editor.view.dispatch(editor.state.tr.setMeta(places, meta))
  change({ add: { id, pos, text } })
  const results = await Promise.allSettled(files.map(async file => upload(file)))
  results.forEach((result, i) => {
    if (result.status === 'rejected') failed(files[i], result.reason)
  })
  if (editor.isDestroyed) return
  const place = placeOf(editor, id)
  change({ remove: id })
  const images = results.flatMap(result =>
    result.status === 'fulfilled' ? [{ type: 'image', attrs: { src: result.value } }] : []
  )
  if (place && images.length > 0) editor.commands.insertContentAt(place.from, images, { updateSelection: false })
}
