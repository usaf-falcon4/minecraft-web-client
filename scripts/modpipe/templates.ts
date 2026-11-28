import fs from 'fs'
import path from 'path'

export const renderTemplate = (name: 'handoff' | 'reflection' | 'review', values: Record<string, string>) => {
  const text = fs.readFileSync(path.join(__dirname, 'templates', `${name}.md`), 'utf8').replaceAll('\r\n', '\n')
  return text.replaceAll(/{{(\w+)}}/g, (_, key: string) => values[key] ?? `{{${key}}}`)
}
