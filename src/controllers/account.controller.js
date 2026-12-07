const mongoose = require("mongoose")
const accountModel = require("../models/account.model")
const { parsePagination, buildPaginationMeta } = require("../utils/pagination")

const ALLOWED_STATUSES = new Set([ "ACTIVE", "FROZEN", "CLOSED" ])

/**
 * - Create a new account for the authenticated user
 * - POST /api/accounts/
 */
async function createAccountController(req, res) {
    const user = req.user
    const { currency } = req.body || {}

    const accountData = { user: user._id }

    if (currency !== undefined) {
        if (typeof currency !== "string" || !currency.trim()) {
            return res.status(400).json({
                message: "Currency must be a non-empty string"
            })
        }
        accountData.currency = currency.trim().toUpperCase()
    }

    const account = await accountModel.create(accountData)

    return res.status(201).json({
        account
    })
}

/**
 * - Get paginated accounts of the logged-in user
 * - GET /api/accounts/
 */
async function getUserAccountsController(req, res) {
    const { page, limit, skip } = parsePagination(req.query)
    const filter = { user: req.user._id }

    if (req.query.status) {
        const status = String(req.query.status).toUpperCase()
        if (!ALLOWED_STATUSES.has(status)) {
            return res.status(400).json({
                message: "Invalid status filter. Allowed values: ACTIVE, FROZEN, CLOSED"
            })
        }
        filter.status = status
    }

    const [ accounts, total ] = await Promise.all([
        accountModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
        accountModel.countDocuments(filter)
    ])

    return res.status(200).json({
        accounts,
        pagination: buildPaginationMeta(total, page, limit)
    })
}

/**
 * - Get balance of a specific account owned by the logged-in user
 * - GET /api/accounts/balance/:accountId
 */
async function getAccountBalanceController(req, res) {
    const { accountId } = req.params

    if (!mongoose.Types.ObjectId.isValid(accountId)) {
        return res.status(400).json({
            message: "Invalid accountId format"
        })
    }

    const account = await accountModel.findOne({
        _id: accountId,
        user: req.user._id
    })

    if (!account) {
        return res.status(404).json({
            message: "Account not found"
        })
    }

    const balance = await account.getBalance()

    return res.status(200).json({
        accountId: account._id,
        currency: account.currency,
        balance
    })
}

module.exports = {
    createAccountController,
    getUserAccountsController,
    getAccountBalanceController
}
