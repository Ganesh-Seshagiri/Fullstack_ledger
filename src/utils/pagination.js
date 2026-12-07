/**
 * Parse and clamp pagination query parameters.
 */
function parsePagination(query = {}, { defaultLimit = 10, maxLimit = 100 } = {}) {
    const parsedPage = Number.parseInt(query.page, 10)
    const parsedLimit = Number.parseInt(query.limit, 10)

    const page = Number.isNaN(parsedPage) || parsedPage < 1 ? 1 : parsedPage
    const limit = Number.isNaN(parsedLimit) || parsedLimit < 1
        ? defaultLimit
        : Math.min(parsedLimit, maxLimit)

    return {
        page,
        limit,
        skip: (page - 1) * limit
    }
}

/**
 * Build standard pagination metadata for list responses.
 */
function buildPaginationMeta(total, page, limit) {
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit)

    return {
        total,
        page,
        limit,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
    }
}

module.exports = {
    parsePagination,
    buildPaginationMeta
}
