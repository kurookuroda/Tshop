import { listDrops, getLatestDrop } from '../../lib/getDrop'
import { loadProducts } from '../../lib/getProduct'
import { getGhost } from '../utils/shop'

/** トップページ用: 最新ドロップ(マージ済み) + 全ドロップ一覧 + 全商品 */
export default defineEventHandler(async () => {
  const [drops, latest, products] = await Promise.all([
    listDrops(),
    getLatestDrop(getGhost()),
    loadProducts()
  ])
  return { drops, latest, products }
})
