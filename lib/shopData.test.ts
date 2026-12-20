import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bundledShopData } from './shopData'

// ドロップは lib/shopData.ts へ明示 import して登録する方式のため、
// data/drops/<id>.json を作っても登録を忘れると無警告で一覧に出ない。
// ファイルと登録が一致していることをここで確かめる。
describe('bundledShopData のドロップ登録', () => {
  const dropsDir = join(process.cwd(), 'data', 'drops')
  const fileIds = readdirSync(dropsDir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => name.slice(0, -'.json'.length))
    .sort()

  it('data/drops のファイルと登録キーが一致する', () => {
    expect(Object.keys(bundledShopData.drops).sort()).toEqual(fileIds)
  })

  it('各ドロップJSONの id がファイル名と一致する', () => {
    for (const id of fileIds) {
      const raw = JSON.parse(readFileSync(join(dropsDir, `${id}.json`), 'utf-8'))
      expect(raw.id, `data/drops/${id}.json`).toBe(id)
    }
  })
})
