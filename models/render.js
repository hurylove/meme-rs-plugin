import path from 'node:path'
import { getConfig, RESOURCES_DIR } from './config.js'

let puppeteerPromise = null

async function getPuppeteer () {
  if (!puppeteerPromise) {
    puppeteerPromise = import('../../../lib/puppeteer/puppeteer.js')
      .then((m) => m.default || m)
      .catch(() => null)
  }
  return await puppeteerPromise
}

export async function renderTemplate (name, data = {}) {
  const puppeteer = await getPuppeteer()
  if (!puppeteer?.screenshots) return null
  const cfg = getConfig()
  const scalePct = Math.min(200, Math.max(50, Number(cfg.render?.renderScale || 100)))
  const tplFile = path.join(RESOURCES_DIR, `${name}.html`)
  const payload = {
    tplFile,
    pluResPath: `${RESOURCES_DIR}/`,
    saveId: path.basename(name),
    imgType: 'jpeg',
    multiPageHeight: 12000,
    scaleStyle: `transform:scale(${scalePct / 100})`,
    pageGotoParams: { waitUntil: 'load', timeout: 60000 },
    ...data
  }
  return await puppeteer.screenshots(`meme-rs-plugin/${name}`, payload)
}
