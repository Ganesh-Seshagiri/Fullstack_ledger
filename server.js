require("dotenv").config()

const app = require("./src/app")
const connectToDB = require("./src/config/db")

const PORT = process.env.PORT || 3000

function validateEnv() {
    const requiredVars = [ "MONGO_URI", "JWT_SECRET" ]
    const missing = requiredVars.filter((name) => !process.env[name])

    if (missing.length > 0) {
        console.error(`Missing required environment variables: ${missing.join(", ")}`)
        process.exit(1)
    }
}

async function startServer() {
    validateEnv()
    await connectToDB()

    app.listen(PORT,"0.0.0.0", () => {
        console.log(`Server is running on port ${PORT}`)
    })
}

startServer()
