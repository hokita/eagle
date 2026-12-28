import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, it, expect } from 'vitest'

const SRC = path.resolve(process.cwd(), 'src')

const TYPE_SCALE = ['text-sm', 'text-base', 'text-xl', 'text-title']

const ACCENT_FILES = ['components/ui/button.tsx', 'components/AppShell.tsx']

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) return sourceFiles(full)
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [full] : []
  })
}

function filesMatching(pattern: RegExp): string[] {
  return sourceFiles(SRC)
    .filter(file => pattern.test(readFileSync(file, 'utf8')))
    .map(file => path.relative(SRC, file))
}

describe('design system', () => {
  it('uses only the 14/16/20/28 type scale', () => {
    const sizes = new Set(
      sourceFiles(SRC).flatMap(file =>
        Array.from(readFileSync(file, 'utf8').matchAll(/\btext-(xs|sm|base|lg|xl|\dxl|title|\[[^\]]+\])\b/g), m => m[0])
      )
    )

    expect([...sizes].filter(size => !TYPE_SCALE.includes(size))).toEqual([])
  })

  it('keeps the accent colour to the primary button and the current nav item', () => {
    expect(filesMatching(/\b(bg|text|border|ring)-primary\b/).sort()).toEqual([...ACCENT_FILES].sort())
  })

  it('has no bordered cards', () => {
    expect(filesMatching(/@\/components\/ui\/card'/)).toEqual([])
  })
})
