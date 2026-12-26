import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { AlertDialog, AlertDialogContent, AlertDialogTitle } from './alert-dialog'

vi.unmock('./alert-dialog')

describe('AlertDialog on the first render', () => {
  // The browser has `document` on the first render and the server has not: content drawn there at once
  // is not what the server sent, and React draws the whole page again.
  it('draws nothing before it mounts, also where there is a document', () => {
    expect(
      renderToString(
        <AlertDialog open>
          <AlertDialogContent>
            <AlertDialogTitle>Refuse?</AlertDialogTitle>
          </AlertDialogContent>
        </AlertDialog>
      )
    ).toBe('')
  })
})
