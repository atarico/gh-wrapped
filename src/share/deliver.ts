const REVOKE_MS = 1000

export type Delivery = 'shared' | 'saved' | 'cancelled'

export const shareable = (file: File) => matchMedia('(pointer: coarse)').matches && Boolean(navigator.canShare?.({ files: [file] }))

export const canShareFiles = (type: string) => shareable(new File([], 'probe', { type }))

const download = (file: File) => {
  const url = URL.createObjectURL(file)
  const link = Object.assign(document.createElement('a'), { href: url, download: file.name })
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_MS)
}

export const deliver = async (file: File): Promise<Delivery> => {
  if (shareable(file)) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    }
  }
  download(file)
  return 'saved'
}
