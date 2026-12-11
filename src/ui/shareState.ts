import type { Copy } from '../story/copy'

export type Scope = 'slide' | 'story'
export type Destination = 'instagram' | 'linkedin' | 'x' | 'native' | 'link' | 'download'
type Outcome = 'shared' | 'saved'

type Task =
  | { status: 'idle' }
  | { status: 'busy'; percent: number | null }
  | { status: 'ready'; file: File; destination: Destination }
  | { status: 'done'; text: string }
  | { status: 'failed' }

export type ShareState = { task: Task; waiting: Destination | null; delivering: boolean }

export type ShareEvent =
  | { type: 'picked'; destination: Destination; percent: number | null; wait: boolean }
  | { type: 'progress'; percent: number }
  | { type: 'rendered'; file: File; destination: Destination; shareable: boolean }
  | { type: 'handing' }
  | { type: 'delivered'; text: string }
  | { type: 'declined' }
  | { type: 'cancelled' }
  | { type: 'failed' }

export const initialShare: ShareState = { task: { status: 'idle' }, waiting: null, delivering: false }

export const shareReducer = (state: ShareState, event: ShareEvent): ShareState => {
  switch (event.type) {
    case 'picked':
      return { ...state, task: { status: 'busy', percent: event.percent }, waiting: event.wait ? event.destination : null }
    case 'progress':
      return { ...state, task: { status: 'busy', percent: event.percent } }
    case 'rendered':
      return { ...state, waiting: null, task: event.shareable ? { status: 'ready', file: event.file, destination: event.destination } : state.task }
    case 'handing':
      return { ...state, delivering: true }
    case 'delivered':
      return { ...state, delivering: false, task: { status: 'done', text: event.text } }
    case 'declined':
      return { ...state, delivering: false }
    case 'cancelled':
      return { ...state, waiting: null, task: { status: 'idle' } }
    case 'failed':
      return { ...state, waiting: null, task: { status: 'failed' } }
  }
}

type Ui = Copy['ui']

const SAVED: Record<Destination, Record<Scope, keyof Ui>> = {
  instagram: { slide: 'savedInstagram', story: 'savedInstagram' },
  linkedin: { slide: 'linkedinImage', story: 'linkedinVideo' },
  x: { slide: 'xImage', story: 'xVideo' },
  native: { slide: 'saved', story: 'saved' },
  link: { slide: 'saved', story: 'saved' },
  download: { slide: 'saved', story: 'saved' },
}

export const doneText = (ui: Ui, outcome: Outcome, destination: Destination, scope: Scope): string =>
  outcome === 'shared' ? ui.shared : (ui[SAVED[destination][scope]] as string)

const LABELS: Record<Destination, (ui: Ui, scope: Scope, native: boolean) => string> = {
  instagram: () => 'Instagram',
  linkedin: (ui, _scope, native) => (native ? ui.postLinkedin : 'LinkedIn'),
  x: (ui, _scope, native) => (native ? ui.postX : 'X'),
  native: (ui, scope) => (scope === 'story' ? ui.shareVideo : ui.shareImage),
  link: (ui) => ui.copyLink,
  download: (ui) => ui.download,
}

export const labelOf = (ui: Ui, destination: Destination, scope: Scope, native: boolean): string => LABELS[destination](ui, scope, native)
