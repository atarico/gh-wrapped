import type { StoryEvent } from '../wrapped/progress'

export const readEvents = async (body: ReadableStream<Uint8Array>, onEvent: (event: StoryEvent) => void): Promise<void> => {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  const flush = (lines: string[]) => lines.filter((line) => line.trim() !== '').forEach((line) => onEvent(JSON.parse(line) as StoryEvent))
  for (;;) {
    const { done, value } = await reader.read()
    buffer += decoder.decode(value, { stream: !done })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    flush(lines)
    if (done) break
  }
  flush([buffer])
}
