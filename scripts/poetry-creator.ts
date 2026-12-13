/**
 * 藏头诗 generator wrapper (port of `src/tools/poetryCreator/index.js`).
 *
 * The original called the external python project with `child_process.exec`
 * (`python3 main.py gen ...`) and resolved the generated sentences on success.
 * This port keeps the same command line, working directory and output parsing,
 * but uses `util.promisify(exec)` instead of callbacks.
 *
 * Requirements (as in the original):
 *  - `python3` on PATH (or set PYTHON);
 *  - a checkout of the poetry creator at `RESOURCE_DIR/poetryCreator`
 *    (default `./resource/poetryCreator`) containing `main.py` and the
 *    checkpoints referenced by the default options.
 *
 * Usage:
 *   pnpm poetry-creator
 *   pnpm poetry-creator -- "我在这里等着你回来" "江流天地外，山色有无中。" True
 *
 * The `create()` default export is kept for programmatic use.
 */
import '@swing/core/env'
import { exec } from 'node:child_process'
import path from 'node:path'
import { promisify } from 'node:util'
import { config } from '@swing/core/config'
import { fileExists } from '@swing/core/utils/fs'

const execAsync = promisify(exec)

const python = 'python3'

const defaults: Record<string, string> = {
  '--model-path': 'checkpoints/tang_199.pth',
  '--pickle-path': 'checkpoints/tang.npz',
  '--start-words': '"深度学习"',
  '--prefix-words': '"江流天地外，山色有无中。"',
  '--acrostic': 'True',
  '--nouse-gpu': '',
}

/**
 * Generate a poem through the python poetry creator.
 *
 * @param s start words (藏头)
 * @param p prefix words
 * @param a acrostic flag ('True' / 'False')
 * @returns generated sentences, or `undefined` when the python process fails
 */
export default async function create(
  s = '深度学习',
  p = '江流天地外，山色有无中。',
  a = 'True'
): Promise<string[] | undefined> {
  console.info(p)

  const cwd = path.join(config.paths.resourceDir, 'poetryCreator')
  if (!fileExists(cwd)) {
    throw new Error(
      `缺少 poetryCreator 资源目录 (missing poetry creator directory): ${cwd}\n` +
        '请把 python 版诗词生成器放到 RESOURCE_DIR/poetryCreator，或通过 RESOURCE_DIR 指定目录。\n' +
        'Place the python poetry creator under RESOURCE_DIR/poetryCreator or set RESOURCE_DIR.'
    )
  }

  const options: Record<string, string> = { ...defaults }
  options['--start-words'] = `"${s}"`
  options['--prefix-words'] = `"${p}"`
  options['--acrostic'] = a

  const optionText: string[] = []
  for (const key of Object.keys(options)) {
    if (options[key]) {
      optionText.push(`${key}=${options[key]}`)
    } else {
      optionText.push(key)
    }
  }

  const command = `${python} main.py gen ${optionText.join(' ')}`

  try {
    const { stdout } = await execAsync(command, { cwd })
    const parts = stdout.split('resource/poetryCreator\u0007')
    if (parts.length < 2) {
      console.error('[poetry-creator] unexpected python output, no result marker found')
      return undefined
    }

    return parts[1]
      .split('。')
      .filter((item) => item.trim() !== '')
      .map((item) => item + '。')
  } catch (error) {
    console.error('[poetry-creator] python process failed:', error instanceof Error ? error.message : error)
    return undefined
  }
}

async function main(): Promise<void> {
  const [, , startWords, prefixWords, acrostic] = process.argv
  const result = await create(startWords, prefixWords, acrostic)

  if (!result) {
    console.error('[poetry-creator] no poem generated')
    process.exit(1)
  }
  console.log(result)
}

// This file is an npm script entrypoint (`pnpm poetry-creator`); `create()` is
// still exported above for programmatic use.
void main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`[poetry-creator] failed: ${message}`)
  process.exit(1)
})
