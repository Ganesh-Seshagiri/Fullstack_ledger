const transactionModel = require("../models/transaction.model")
const ledgerModel = require("../models/ledger.model")
const accountModel = require("../models/account.model")
const emailService = require("../services/email.service")
const mongoose = require("mongoose")
const { parsePagination, buildPaginationMeta } = require("../utils/pagination")

const ALLOWED_TRANSACTION_STATUSES = new Set([ "PENDING", "COMPLETED", "FAILED", "REVERSED" ])
const ALLOWED_LEDGER_TYPES = new Set([ "DEBIT", "CREDIT" ])

/**
 * Handle idempotent replay if a transaction with the same key already exists.
 */
function respondForExistingTransaction(res, existingTransaction) {
    if (existingTransaction.status === "COMPLETED") {
        return res.status(200).json({
            message: "Transaction already processed",
            transaction: existingTransaction
        })
    }

    if (existingTransaction.status === "PENDING") {
        return res.status(200).json({
            message: "Transaction is still processing"
        })
    }

    if (existingTransaction.status === "FAILED") {
        return res.status(500).json({
            message: "Transaction processing failed, please retry"
        })
    }

    if (existingTransaction.status === "REVERSED") {
        return res.status(500).json({
            message: "Transaction was reversed, please retry"
        })
    }

    return res.status(409).json({
        message: "Duplicate idempotency key"
    })
}

/**
 * Execute an atomic double-entry transfer inside a MongoDB ACID session.
 */
async function executeLedgerTransfer({
    fromAccountId,
    toAccountId,
    amount,
    idempotencyKey,
    checkSenderBalance = false,
    fromAccountDoc = null
}) {
    const session = await mongoose.startSession()

    try {
        session.startTransaction()

        if (checkSenderBalance && fromAccountDoc) {
            const balance = await fromAccountDoc.getBalance(session)
            if (balance < amount) {
                await session.abortTransaction()
                return { insufficientBalance: true, balance }
            }
        }

        const [ pendingTransaction ] = await transactionModel.create([ {
            fromAccount: fromAccountId,
            toAccount: toAccountId,
            amount,
            idempotencyKey,
            status: "PENDING"
        } ], { session })

        await ledgerModel.create([ {
            account: fromAccountId,
            amount,
            transaction: pendingTransaction._id,
            type: "DEBIT"
        } ], { session })

        await ledgerModel.create([ {
            account: toAccountId,
            amount,
            transaction: pendingTransaction._id,
            type: "CREDIT"
        } ], { session })

        const completedTransaction = await transactionModel.findByIdAndUpdate(
            pendingTransaction._id,
            { status: "COMPLETED" },
            { session, new: true }
        )

        await session.commitTransaction()
        return { transaction: completedTransaction }
    } catch (error) {
        if (session.inTransaction()) {
            await session.abortTransaction()
        }
        throw error
    } finally {
        await session.endSession()
    }
}

/**
 * - Create a new fund transfer transaction
 * - POST /api/transactions/
 */
async function createTransaction(req, res) {
    const { fromAccount, toAccount, amount, idempotencyKey } = req.body

    if (!fromAccount || !toAccount || amount === undefined || amount === null || !idempotencyKey) {
        return res.status(400).json({
            message: "fromAccount, toAccount, amount and idempotencyKey are required"
        })
    }

    if (!mongoose.Types.ObjectId.isValid(fromAccount) || !mongoose.Types.ObjectId.isValid(toAccount)) {
        return res.status(400).json({
            message: "Invalid fromAccount or toAccount format"
        })
    }

    if (String(fromAccount) === String(toAccount)) {
        return res.status(400).json({
            message: "fromAccount and toAccount cannot be the same"
        })
    }

    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        return res.status(400).json({
            message: "Amount must be a positive number"
        })
    }

    const [ fromUserAccount, toUserAccount ] = await Promise.all([
        accountModel.findById(fromAccount),
        accountModel.findById(toAccount)
    ])

    if (!fromUserAccount || !toUserAccount) {
        return res.status(404).json({
            message: "Invalid fromAccount or toAccount"
        })
    }

    if (!fromUserAccount.user.equals(req.user._id)) {
        return res.status(403).json({
            message: "Forbidden: you do not own the source account"
        })
    }

    const existingTransaction = await transactionModel.findOne({ idempotencyKey })
    if (existingTransaction) {
        if (!existingTransaction.fromAccount.equals(fromUserAccount._id)) {
            return res.status(409).json({
                message: "Idempotency key is already associated with another transaction"
            })
        }
        return respondForExistingTransaction(res, existingTransaction)
    }

    if (fromUserAccount.status !== "ACTIVE" || toUserAccount.status !== "ACTIVE") {
        return res.status(400).json({
            message: "Both fromAccount and toAccount must be ACTIVE to process transaction"
        })
    }

    if (fromUserAccount.currency !== toUserAccount.currency) {
        return res.status(400).json({
            message: `Currency mismatch: ${fromUserAccount.currency} cannot be transferred to ${toUserAccount.currency}`
        })
    }

    try {
        const result = await executeLedgerTransfer({
            fromAccountId: fromAccount,
            toAccountId: toAccount,
            amount: parsedAmount,
            idempotencyKey,
            checkSenderBalance: true,
            fromAccountDoc: fromUserAccount
        })

        if (result.insufficientBalance) {
            return res.status(400).json({
                message: `Insufficient balance. Current balance is ${result.balance}. Requested amount is ${parsedAmount}`
            })
        }

        emailService
            .sendTransactionEmail(
                req.user.email,
                req.user.name,
                parsedAmount,
                toAccount,
                fromUserAccount.currency
            )
            .catch((err) => {
                console.error("Failed to send transaction email:", err.message)
            })

        return res.status(201).json({
            message: "Transaction completed successfully",
            transaction: result.transaction
        })
    } catch (error) {
        if (error.code === 11000) {
            const concurrentTx = await transactionModel.findOne({ idempotencyKey })
            if (concurrentTx && concurrentTx.fromAccount.equals(fromUserAccount._id)) {
                return respondForExistingTransaction(res, concurrentTx)
            }
            return res.status(409).json({
                message: "Duplicate idempotency key"
            })
        }

        console.error("Transaction failed:", error.message)
        return res.status(500).json({
            message: "Transaction could not be processed, please retry"
        })
    }
}

/**
 * - Create initial funds transaction from system user
 * - POST /api/transactions/system/initial-funds
 */
async function createInitialFundsTransaction(req, res) {
    const { toAccount, amount, idempotencyKey } = req.body

    if (!toAccount || amount === undefined || amount === null || !idempotencyKey) {
        return res.status(400).json({
            message: "toAccount, amount and idempotencyKey are required"
        })
    }

    if (!mongoose.Types.ObjectId.isValid(toAccount)) {
        return res.status(400).json({
            message: "Invalid toAccount format"
        })
    }

    const parsedAmount = Number(amount)
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        return res.status(400).json({
            message: "Amount must be a positive number"
        })
    }

    const existingTransaction = await transactionModel.findOne({ idempotencyKey })
    if (existingTransaction) {
        return respondForExistingTransaction(res, existingTransaction)
    }

    const [ toUserAccount, fromUserAccount ] = await Promise.all([
        accountModel.findById(toAccount),
        accountModel.findOne({ user: req.user._id })
    ])

    if (!toUserAccount) {
        return res.status(404).json({
            message: "Invalid toAccount"
        })
    }

    if (!fromUserAccount) {
        return res.status(404).json({
            message: "System user account not found"
        })
    }

    if (fromUserAccount._id.equals(toUserAccount._id)) {
        return res.status(400).json({
            message: "System account and destination account cannot be the same"
        })
    }

    if (fromUserAccount.status !== "ACTIVE" || toUserAccount.status !== "ACTIVE") {
        return res.status(400).json({
            message: "Both system account and toAccount must be ACTIVE"
        })
    }

    if (fromUserAccount.currency !== toUserAccount.currency) {
        return res.status(400).json({
            message: `Currency mismatch: ${fromUserAccount.currency} cannot be transferred to ${toUserAccount.currency}`
        })
    }

    try {
        const result = await executeLedgerTransfer({
            fromAccountId: fromUserAccount._id,
            toAccountId: toAccount,
            amount: parsedAmount,
            idempotencyKey
        })

        return res.status(201).json({
            message: "Initial funds transaction completed successfully",
            transaction: result.transaction
        })
    } catch (error) {
        if (error.code === 11000) {
            const concurrentTx = await transactionModel.findOne({ idempotencyKey })
            if (concurrentTx) {
                return respondForExistingTransaction(res, concurrentTx)
            }
            return res.status(409).json({
                message: "Duplicate idempotency key"
            })
        }

        console.error("Initial funds transaction failed:", error.message)
        return res.status(500).json({
            message: "Initial funds transaction failed, please retry"
        })
    }
}

/**
 * - Get paginated transaction history for the logged-in user
 * - GET /api/transactions/
 * - Query params: page, limit, accountId, status, type (DEBIT|CREDIT when accountId is provided)
 */
async function getTransactionHistory(req, res) {
    const { page, limit, skip } = parsePagination(req.query)
    const { accountId, status, type } = req.query

    const userAccounts = await accountModel.find({ user: req.user._id }).select("_id")
    const userAccountIds = userAccounts.map((acc) => acc._id)

    if (userAccountIds.length === 0) {
        return res.status(200).json({
            transactions: [],
            pagination: buildPaginationMeta(0, page, limit)
        })
    }

    const filter = {}

    if (accountId) {
        if (!mongoose.Types.ObjectId.isValid(accountId)) {
            return res.status(400).json({
                message: "Invalid accountId format"
            })
        }

        const isOwned = userAccountIds.some((id) => id.equals(accountId))
        if (!isOwned) {
            return res.status(404).json({
                message: "Account not found"
            })
        }

        if (type) {
            const normalizedType = String(type).toUpperCase()
            if (!ALLOWED_LEDGER_TYPES.has(normalizedType)) {
                return res.status(400).json({
                    message: "Invalid type filter. Allowed values: DEBIT, CREDIT"
                })
            }

            if (normalizedType === "DEBIT") {
                filter.fromAccount = accountId
            } else {
                filter.toAccount = accountId
            }
        } else {
            filter.$or = [
                { fromAccount: accountId },
                { toAccount: accountId }
            ]
        }
    } else {
        if (type) {
            return res.status(400).json({
                message: "The type filter (DEBIT/CREDIT) requires an accountId query parameter"
            })
        }

        filter.$or = [
            { fromAccount: { $in: userAccountIds } },
            { toAccount: { $in: userAccountIds } }
        ]
    }

    if (status) {
        const normalizedStatus = String(status).toUpperCase()
        if (!ALLOWED_TRANSACTION_STATUSES.has(normalizedStatus)) {
            return res.status(400).json({
                message: "Invalid status filter. Allowed values: PENDING, COMPLETED, FAILED, REVERSED"
            })
        }
        filter.status = normalizedStatus
    }

    const [ transactions, total ] = await Promise.all([
        transactionModel
            .find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate("fromAccount", "currency status")
            .populate("toAccount", "currency status"),
        transactionModel.countDocuments(filter)
    ])

    return res.status(200).json({
        transactions,
        pagination: buildPaginationMeta(total, page, limit)
    })
}

/**
 * - Get single transaction details and its immutable ledger entries
 * - GET /api/transactions/:transactionId
 */
async function getTransactionById(req, res) {
    const { transactionId } = req.params

    if (!mongoose.Types.ObjectId.isValid(transactionId)) {
        return res.status(400).json({
            message: "Invalid transactionId format"
        })
    }

    const transaction = await transactionModel
        .findById(transactionId)
        .populate("fromAccount", "user currency status")
        .populate("toAccount", "user currency status")

    if (!transaction) {
        return res.status(404).json({
            message: "Transaction not found"
        })
    }

    const isOwner =
        transaction.fromAccount?.user?.equals(req.user._id) ||
        transaction.toAccount?.user?.equals(req.user._id)

    if (!isOwner) {
        return res.status(403).json({
            message: "Forbidden: you do not have access to this transaction"
        })
    }

    const ledgerEntries = await ledgerModel
        .find({ transaction: transaction._id })
        .sort({ createdAt: 1 })

    return res.status(200).json({
        transaction,
        ledgerEntries
    })
}

module.exports = {
    createTransaction,
    createInitialFundsTransaction,
    getTransactionHistory,
    getTransactionById
}
