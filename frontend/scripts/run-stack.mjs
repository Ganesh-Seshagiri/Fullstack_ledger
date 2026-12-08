import { spawn } from 'node:child_process'
import path from 'node:path'
import process from 'node:process'

const mode = process.argv[2] === 'start' ? 'start' : 'dev'
const frontendDir = process.cwd()
const backendDir = path.resolve(frontendDir, '..')
const backendUrl = process.env.BACKEND_URL || 'http://127.0.0.1:3000'
const frontendPort = process.env.PORT || '5173'

async function isBackendUp() {
  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 1200)
    const res = await fetch(`${backendUrl}/`, { signal: controller.signal })
    clearTimeout(timer)
    return res.ok
  } catch {
    return false
  }
}

function prefixStream(stream, label) {
  let buffer = ''
  stream.on('data', (chunk) => {
    buffer += chunk.toString()
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      if (line.length > 0) {
        console.log(`[${label}] ${line}`)
      }
    }
  })
  stream.on('end', () => {
    if (buffer.length > 0) {
      console.log(`[${label}] ${buffer}`)
    }
  })
}

async function waitForBackend(timeoutMs = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (await isBackendUp()) return true
    await new Promise((r) => setTimeout(r, 300))
  }
  return false
}

async function main() {
  const children = []
  let shuttingDown = false

  const shutdown = (exitCode = 0) => {
    if (shuttingDown) return
    shuttingDown = true
    for (const child of children) {
      if (!child.killed) {
        child.kill('SIGTERM')
      }
    }
    setTimeout(() => process.exit(exitCode), 250)
  }

  process.on('SIGINT', () => shutdown(0))
  process.on('SIGTERM', () => shutdown(0))

  const alreadyUp = await isBackendUp()
  if (alreadyUp) {
    console.log(`[backend] Using already-running Ledger API at ${backendUrl}`)
  } else {
    console.log(`[backend] Starting unmodified backend server (${backendDir})...`)
    const backend = spawn(process.execPath, ['server.js'], {
      cwd: backendDir,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    children.push(backend)
    prefixStream(backend.stdout, 'backend')
    prefixStream(backend.stderr, 'backend')

    backend.on('exit', (code) => {
      if (!shuttingDown) {
        console.error(`[backend] Exited with code ${code ?? 1}`)
        shutdown(code ?? 1)
      }
    })

    const ready = await waitForBackend()
    if (!ready) {
      console.warn('[backend] Still starting up; launching Next.js proxy anyway...')
    }
  }

  console.log(`[frontend] Starting Next.js (${mode}) on http://localhost:${frontendPort}...`)
  const nextBin = path.join(frontendDir, 'node_modules', 'next', 'dist', 'bin', 'next')
  const nextArgs =
    mode === 'dev'
      ? [nextBin, 'dev', '--turbopack', '-p', String(frontendPort)]
      : [nextBin, 'start', '-p', String(frontendPort)]
  const frontend = spawn(
    process.execPath,
    nextArgs,
    {
      cwd: frontendDir,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
  children.push(frontend)
  prefixStream(frontend.stdout, 'frontend')
  prefixStream(frontend.stderr, 'frontend')

  frontend.on('exit', (code) => {
    if (!shuttingDown) {
      shutdown(code ?? 0)
    }
  })
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
