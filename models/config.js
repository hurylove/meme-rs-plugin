import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import YAML from 'yaml'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
export const PLUGIN_ROOT = path.resolve(__dirname, '..')
export const CONFIG_DIR = path.join(PLUGIN_ROOT, 'config')
export const DEFAULT_CONFIG_PATH = path.join(CONFIG_DIR, 'default_config.yaml')
export const USER_CONFIG_PATH = path.join(CONFIG_DIR, 'config.yaml')
export const DATA_DIR = path.join(PLUGIN_ROOT, 'data')
export const RESOURCES_DIR = path.join(PLUGIN_ROOT, 'resources')

function isPlainObject (val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val)
}

export function deepMerge (base, override) {
  const result = { ...base }
  if (!isPlainObject(override)) return result
  for (const [key, val] of Object.entries(override)) {
    if (isPlainObject(val) && isPlainObject(result[key])) {
      result[key] = deepMerge(result[key], val)
    } else if (val !== undefined) {
      result[key] = val
    }
  }
  return result
}

export function loadConfig () {
  const defRaw = fs.readFileSync(DEFAULT_CONFIG_PATH, 'utf8')
  const defCfg = YAML.parse(defRaw) || {}
  if (!fs.existsSync(USER_CONFIG_PATH)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true })
    fs.copyFileSync(DEFAULT_CONFIG_PATH, USER_CONFIG_PATH)
  }
  let userCfg = {}
  try {
    const userRaw = fs.readFileSync(USER_CONFIG_PATH, 'utf8')
    userCfg = YAML.parse(userRaw) || {}
  } catch (err) {
    globalThis.logger?.warn?.(`[meme-rs-plugin] 解析 config.yaml 失败，回退默认配置: ${err.message}`)
  }
  return deepMerge(defCfg, userCfg)
}

let currentConfig = loadConfig()

export function getConfig () {
  return currentConfig
}

export function reloadConfig () {
  currentConfig = loadConfig()
  return currentConfig
}
