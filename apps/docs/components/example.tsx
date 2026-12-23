import { ServerCodeBlock } from 'fumadocs-ui/components/codeblock.rsc'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { FC } from 'react'

import { ExampleFrame } from './example-frame'
import type { ExampleFile } from './live'

/** A live example, with its own source one tab away. */
export const Example: FC<{ file: ExampleFile }> = async ({ file }) => {
  const code = await readFile(join(process.cwd(), 'examples', file), 'utf8')

  return (
    <ExampleFrame
      file={file}
      code={<ServerCodeBlock code={code} lang={file.endsWith('x') ? 'tsx' : 'ts'} codeblock={{ className: 'my-0 rounded-none border-0' }} />}
    />
  )
}
