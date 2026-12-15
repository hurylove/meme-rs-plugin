export function resolveListPage (rawPage, totalItems, pageSize = 48) {
  const safeSize = Math.max(1, Number(pageSize) || 48)
  const count = Math.max(0, Number(totalItems) || 0)
  const totalPages = Math.max(1, Math.ceil(count / safeSize))
  let page = Number.parseInt(String(rawPage ?? '').trim(), 10)
  if (!Number.isFinite(page) || page < 1) page = 1
  if (page > totalPages) page = totalPages
  const start = (page - 1) * safeSize
  const end = Math.min(count, start + safeSize)
  return {
    page,
    totalPages,
    pageSize: safeSize,
    start,
    end,
    hasPrev: page > 1,
    hasNext: page < totalPages,
    prevPage: page > 1 ? page - 1 : null,
    nextPage: page < totalPages ? page + 1 : null
  }
}
