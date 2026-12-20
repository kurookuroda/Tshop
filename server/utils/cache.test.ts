import { describe, it, expect, vi, beforeEach } from 'vitest'
import { invalidateDropCache, invalidateAllDropCache, getCacheKeys } from './cache'

const mockStorage = {
  removeItem: vi.fn(),
  getKeys: vi.fn()
}

// cache.ts は Nitro 自動インポートのグローバル useStorage を使う
vi.stubGlobal('useStorage', () => mockStorage)

describe('cache', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('invalidateDropCache', () => {
    it('コロン区切りのキー形式で dropId を削除する', async () => {
      mockStorage.getKeys.mockResolvedValue([
        'nitro:routes:drop:2026-08.json',
        'nitro:routes:drop:2026-09.json',
        'nitro:routes:_nuxt:something'
      ])

      await invalidateDropCache('2026-08')

      expect(mockStorage.getKeys).toHaveBeenCalledWith('nitro:routes')
      expect(mockStorage.removeItem).toHaveBeenCalledTimes(1)
      expect(mockStorage.removeItem).toHaveBeenCalledWith('nitro:routes:drop:2026-08.json')
    })

    it('スラッシュ区切りのキー形式でも削除する', async () => {
      mockStorage.getKeys.mockResolvedValue([
        'nitro:routes/drop/2026-08.json',
        'nitro:routes/drop/2026-09.json'
      ])

      await invalidateDropCache('2026-08')

      expect(mockStorage.removeItem).toHaveBeenCalledTimes(1)
      expect(mockStorage.removeItem).toHaveBeenCalledWith('nitro:routes/drop/2026-08.json')
    })

    it('キーが見つからない場合は削除しない', async () => {
      mockStorage.getKeys.mockResolvedValue([
        'nitro:routes:drop:2026-09.json'
      ])

      await invalidateDropCache('2026-08')

      expect(mockStorage.removeItem).not.toHaveBeenCalled()
    })

    it('複数のキーがマッチした場合はすべて削除する', async () => {
      mockStorage.getKeys.mockResolvedValue([
        'nitro:routes:drop:2026-08.json',
        'nitro:routes:drop:2026-08:variant.json'
      ])

      await invalidateDropCache('2026-08')

      expect(mockStorage.removeItem).toHaveBeenCalledTimes(2)
    })

    it('コロンとスラッシュが混在していてもマッチするものを削除する', async () => {
      mockStorage.getKeys.mockResolvedValue([
        'nitro:routes:drop:2026-08.json',
        'nitro:routes/drop/2026-08/prerender.json'
      ])

      await invalidateDropCache('2026-08')

      expect(mockStorage.removeItem).toHaveBeenCalledTimes(2)
    })

    it('mydrop:2026-08 のような誤マッチはしない', async () => {
      mockStorage.getKeys.mockResolvedValue([
        'nitro:routes:mydrop:2026-08.json',
        'nitro:routes:drop:2026-09.json'
      ])

      await invalidateDropCache('2026-08')

      expect(mockStorage.removeItem).not.toHaveBeenCalled()
    })

    it('drop2026-08 のような区切りなしはマッチしない', async () => {
      mockStorage.getKeys.mockResolvedValue([
        'nitro:routes:drop2026-08.json'
      ])

      await invalidateDropCache('2026-08')

      expect(mockStorage.removeItem).not.toHaveBeenCalled()
    })
  })

  describe('invalidateAllDropCache', () => {
    it('コロン区切りの drop キーをすべて削除する', async () => {
      mockStorage.getKeys.mockResolvedValue([
        'nitro:routes:drop:2026-08.json',
        'nitro:routes:drop:2026-09.json',
        'nitro:routes:_nuxt:something'
      ])

      await invalidateAllDropCache()

      expect(mockStorage.getKeys).toHaveBeenCalledWith('nitro:routes')
      expect(mockStorage.removeItem).toHaveBeenCalledTimes(2)
      expect(mockStorage.removeItem).toHaveBeenCalledWith('nitro:routes:drop:2026-08.json')
      expect(mockStorage.removeItem).toHaveBeenCalledWith('nitro:routes:drop:2026-09.json')
    })

    it('スラッシュ区切りの drop キーも削除する', async () => {
      mockStorage.getKeys.mockResolvedValue([
        'nitro:routes/drop/2026-08.json',
        'nitro:routes/drop/2026-09.json',
        'nitro:routes/_nuxt/something'
      ])

      await invalidateAllDropCache()

      expect(mockStorage.removeItem).toHaveBeenCalledTimes(2)
    })

    it('drop キーがない場合は何も削除しない', async () => {
      mockStorage.getKeys.mockResolvedValue([
        'nitro:routes:_nuxt:something'
      ])

      await invalidateAllDropCache()

      expect(mockStorage.removeItem).not.toHaveBeenCalled()
    })

    it('mydrop: のような誤マッチはしない', async () => {
      mockStorage.getKeys.mockResolvedValue([
        'nitro:routes:mydrop:2026-08.json',
        'nitro:routes:other:something'
      ])

      await invalidateAllDropCache()

      expect(mockStorage.removeItem).not.toHaveBeenCalled()
    })
  })

  describe('getCacheKeys', () => {
    it('全storageキーを返す', async () => {
      mockStorage.getKeys.mockResolvedValue([
        'nitro:routes:drop:2026-08.json'
      ])

      const keys = await getCacheKeys()
      expect(keys).toEqual(['nitro:routes:drop:2026-08.json'])
    })
  })
})
