const express = require("express")
const cookieParser = require("cookie-parser")

const app = express()

app.use(express.json())
app.use(cookieParser())

/**
 * - Routes required
 */
const authRouter = require("./routes/auth.routes")
const accountRouter = require("./routes/account.routes")
const transactionRoutes = require("./routes/transaction.routes")

/**
 * - Use Routes
 */
app.get("/", (req, res) => {
    res.json({ status: "ok", message: "Ledger Service is up and running" })
})

app.use("/api/auth", authRouter)
app.use("/api/accounts", accountRouter)
app.use("/api/transactions", transactionRoutes)

/**
 * - 404 Not Found Handler
 */
app.use((req, res) => {
    res.status(404).json({
        message: `Route not found: ${req.method} ${req.originalUrl}`
    })
})

/**
 * - Global Error Handler
 */
app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err)
    }

    if (err.name === "ValidationError") {
        const messages = Object.values(err.errors).map((e) => e.message)
        return res.status(400).json({
            message: messages.join(", ")
        })
    }

    if (err.name === "CastError") {
        return res.status(400).json({
            message: `Invalid ${err.path}: ${err.value}`
        })
    }

    if (err.code === 11000) {
        const duplicateField = Object.keys(err.keyPattern || {})[0] || "field"
        return res.status(409).json({
            message: `Duplicate value for ${duplicateField}`
        })
    }

    console.error("Unhandled error:", err)
    return res.status(err.statusCode || 500).json({
        message: err.statusCode ? err.message : "Internal server error"
    })
})

module.exports = app
