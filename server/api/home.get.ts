import { listDrops, getLatestDrop } from '../../lib/getDrop'
import { loadProducts } from '../../lib/getProduct'
import { DROPS_DIR, PRODUCTS_PATH, getGhost } from '../utils/shop'

/** トップページ用: 最新ドロップ(マージ済み) + 全ドロップ一覧 + 全商品 */
export default defineEventHandler(async () => {
  const [drops, latest, products] = await Promise.all([
    listDrops(DROPS_DIR),
    getLatestDrop(DROPS_DIR, PRODUCTS_PATH, getGhost()),
    loadProducts(PRODUCTS_PATH)
  ])
  return { drops, latest, products }
})
