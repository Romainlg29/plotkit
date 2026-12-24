// Writes the version of the packages in the frontmatter of the skills they ship (`library_version`), so that an agent can tell
// which version a skill is about. Runs after `changeset version` (`pnpm version-packages`).
import { globSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const packagesDirectory = fileURLToPath(new URL('../packages', import.meta.url))
const { version } = JSON.parse(readFileSync(join(packagesDirectory, 'core/package.json'), 'utf8'))

for (const file of globSync('*/skills/*/SKILL.md', { cwd: packagesDirectory })) {
  const path = join(packagesDirectory, file)
  const text = readFileSync(path, 'utf8')
  const stamped = text.replace(/^( *library_version: ).*$/m, `$1'${version}'`)

  if (stamped !== text) writeFileSync(path, stamped)
}
