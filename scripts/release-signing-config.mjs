import { writeFileSync } from 'node:fs'

const pubkey = process.env.LIBREGATE_UPDATER_PUBLIC_KEY?.trim()
const decoded = Buffer.from(pubkey ?? '', 'base64').toString('utf8')
if (
  !/^untrusted comment: [^\n]+\r?\nRW[A-Za-z0-9+/]+={0,2}(?:\r?\n)?$/.test(
    decoded,
  )
) {
  throw new Error(
    'LIBREGATE_UPDATER_PUBLIC_KEY must be a Tauri updater public key',
  )
}

const config = {
  bundle: { createUpdaterArtifacts: true },
  plugins: { updater: { pubkey } },
}

if (process.platform === 'win32') {
  const certificateThumbprint = process.env.WINDOWS_SIGNING_THUMBPRINT
  if (!/^[0-9a-f]{40}$/i.test(certificateThumbprint ?? '')) {
    throw new Error('Missing Windows signing certificate thumbprint')
  }
  config.bundle.windows = {
    certificateThumbprint,
    timestampUrl: 'http://timestamp.digicert.com',
    tsp: true,
  }
}

if (process.platform === 'darwin') {
  config.bundle.macOS = { signingIdentity: null, hardenedRuntime: true }
}

writeFileSync('src-tauri/tauri.release.generated.json', JSON.stringify(config))
