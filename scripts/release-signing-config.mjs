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

writeFileSync('src-tauri/tauri.release.generated.json', JSON.stringify(config))
