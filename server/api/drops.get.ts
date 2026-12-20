import { listDrops } from '../../lib/getDrop'
import { DROPS_DIR } from '../utils/shop'

/** 全ドロップの一覧(publishedAt の新しい順)。バックナンバー表示用 */
export default defineEventHandler(async () => {
  return listDrops(DROPS_DIR)
})
