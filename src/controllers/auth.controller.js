const userModel = require("../models/user.model")
const jwt = require("jsonwebtoken")
const emailService = require("../services/email.service")
const tokenBlackListModel = require("../models/blackList.model")
const { extractToken } = require("../middleware/auth.middleware")

const TOKEN_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000

function getCookieOptions() {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        maxAge: TOKEN_MAX_AGE_MS
    }
}

function signAuthToken(userId) {
    return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "3d" })
}

/**
 * - User register controller
 * - POST /api/auth/register
 */
async function userRegisterController(req, res) {
    const { email, password, name } = req.body

    if (!email || !password || !name) {
        return res.status(400).json({
            message: "Name, email, and password are required"
        })
    }

    const normalizedEmail = String(email).trim().toLowerCase()
    const isExists = await userModel.findOne({ email: normalizedEmail })

    if (isExists) {
        return res.status(422).json({
            message: "User already exists with email.",
            status: "failed"
        })
    }

    const user = await userModel.create({
        email: normalizedEmail,
        password,
        name: String(name).trim()
    })

    const token = signAuthToken(user._id)

    res.cookie("token", token, getCookieOptions())

    res.status(201).json({
        user: {
            _id: user._id,
            email: user.email,
            name: user.name
        },
        token
    })

    emailService.sendRegistrationEmail(user.email, user.name).catch((err) => {
        console.error("Failed to send registration email:", err.message)
    })
}

/**
 * - User login controller
 * - POST /api/auth/login
 */
async function userLoginController(req, res) {
    const { email, password } = req.body

    if (!email || !password) {
        return res.status(400).json({
            message: "Email and password are required"
        })
    }

    const normalizedEmail = String(email).trim().toLowerCase()
    const user = await userModel.findOne({ email: normalizedEmail }).select("+password")

    if (!user) {
        return res.status(401).json({
            message: "Email or password is INVALID"
        })
    }

    const isValidPassword = await user.comparePassword(password)

    if (!isValidPassword) {
        return res.status(401).json({
            message: "Email or password is INVALID"
        })
    }

    const token = signAuthToken(user._id)

    res.cookie("token", token, getCookieOptions())

    res.status(200).json({
        user: {
            _id: user._id,
            email: user.email,
            name: user.name
        },
        token
    })
}

/**
 * - User logout controller
 * - POST /api/auth/logout
 */
async function userLogoutController(req, res) {
    const token = extractToken(req)

    if (token) {
        // Upsert makes logout idempotent if the same token is logged out more than once.
        await tokenBlackListModel.updateOne(
            { token },
            { $setOnInsert: { token } },
            { upsert: true }
        )
    }

    res.clearCookie("token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict"
    })

    return res.status(200).json({
        message: "User logged out successfully"
    })
}

module.exports = {
    userRegisterController,
    userLoginController,
    userLogoutController
}
