const userModel = require("../models/user.model")
const jwt = require("jsonwebtoken")
const tokenBlackListModel = require("../models/blackList.model")

/**
 * Extract bearer or cookie JWT from the incoming request.
 */
function extractToken(req) {
    if (req.cookies?.token) {
        return req.cookies.token
    }

    const authHeader = req.headers.authorization
    if (authHeader && authHeader.startsWith("Bearer ")) {
        return authHeader.slice(7).trim()
    }

    return null
}

/**
 * Shared authentication helper for standard and system users.
 */
async function authenticateRequest(req, res, next, { requireSystemUser = false } = {}) {
    const token = extractToken(req)

    if (!token) {
        return res.status(401).json({
            message: "Unauthorized access, token is missing"
        })
    }

    const isBlacklisted = await tokenBlackListModel.findOne({ token })

    if (isBlacklisted) {
        return res.status(401).json({
            message: "Unauthorized access, token is invalid"
        })
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)

        const query = userModel.findById(decoded.userId)
        if (requireSystemUser) {
            query.select("+systemUser")
        }

        const user = await query

        if (!user) {
            return res.status(401).json({
                message: "Unauthorized access, user not found"
            })
        }

        if (requireSystemUser && !user.systemUser) {
            return res.status(403).json({
                message: "Forbidden access, not a system user"
            })
        }

        req.user = user
        return next()
    } catch (err) {
        return res.status(401).json({
            message: "Unauthorized access, token is invalid"
        })
    }
}

function authMiddleware(req, res, next) {
    return authenticateRequest(req, res, next)
}

function authSystemUserMiddleware(req, res, next) {
    return authenticateRequest(req, res, next, { requireSystemUser: true })
}

module.exports = {
    authMiddleware,
    authSystemUserMiddleware,
    extractToken
}
