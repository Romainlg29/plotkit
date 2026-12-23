interface EntryPoint {
  /** The import path an app writes. */
  importPath: string
  /** The entry file, relative to the repository root. */
  file: string
  /** The page's file name under reference/. */
  slug: string
  title: string
  description: string
  /** One page per source folder instead of one page for the whole entry point. */
  splitByGroup?: boolean
  /** Fails the build for an export without a description, or a function, class or component without an `@example`. */
  requireDocumentation?: boolean
}

export interface Section {
  section: string
  repositoryPath: string
  entryPoints: EntryPoint[]
}

export const SECTIONS: Section[] = [
  {
    section: 'react',
    repositoryPath: 'packages/react',
    entryPoints: [
      {
        importPath: '@plotkit/react',
        file: 'packages/react/src/index.ts',
        slug: 'react',
        title: 'React',
        description: 'Every component and hook in @plotkit/react.',
        requireDocumentation: true,
      },
      {
        importPath: '@plotkit/react/fiber',
        file: 'packages/react/src/fiber/index.ts',
        slug: 'fiber',
        title: 'React Three Fiber',
        description: 'A plot inside a scene, in @plotkit/react/fiber.',
        requireDocumentation: true,
      },
    ],
  },
  {
    section: 'three',
    repositoryPath: 'packages/three',
    entryPoints: [
      {
        importPath: '@plotkit/three',
        file: 'packages/three/src/index.ts',
        slug: 'three',
        title: 'three.js',
        description: 'Every class and type in @plotkit/three.',
        splitByGroup: true,
        requireDocumentation: true,
      },
      {
        importPath: '@plotkit/three/nodes',
        file: 'packages/three/src/nodes/index.ts',
        slug: 'nodes',
        title: 'Nodes',
        description: 'The shader parts for marks of your own, in @plotkit/three/nodes.',
        requireDocumentation: true,
      },
    ],
  },
  {
    section: 'core',
    repositoryPath: 'packages/core',
    entryPoints: [
      {
        importPath: '@plotkit/core',
        file: 'packages/core/src/index.ts',
        slug: 'core',
        title: 'Core',
        description: 'Every class, function and type in @plotkit/core.',
        requireDocumentation: true,
      },
    ],
  },
]
