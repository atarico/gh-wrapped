import { useRef } from 'react'
import type { Copy } from '../story/copy'
import type { Locale } from '../story/locale'

const TITLE = 'forget-title'
const DELETE = 'delete'

type Props = { ui: Copy['ui']; locale: Locale; login: string }

export function Forget({ ui, locale, login }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { forget } = ui

  const closed = () => {
    const element = dialog.current
    if (!element) return
    const chosen = element.returnValue
    element.returnValue = ''
    if (chosen === DELETE) location.assign(`/api/auth/login?lang=${locale}&intent=forget`)
  }

  return (
    <>
      <button type="button" className="forget" onClick={() => dialog.current?.showModal()}>
        {forget.open}
      </button>
      <dialog ref={dialog} className="share-dialog forget-dialog" aria-labelledby={TITLE} onClose={closed} {...{ closedby: 'any' }}>
        <form method="dialog" className="forget-body">
          <h1 id={TITLE}>{forget.title}</h1>
          <p>{forget.body(`${location.host}/${login.toLowerCase()}`)}</p>
          <div>
            <button type="submit" value="cancel" autoFocus>
              {forget.cancel}
            </button>
            <button type="submit" value={DELETE} data-danger>
              {forget.confirm}
            </button>
          </div>
        </form>
      </dialog>
    </>
  )
}
