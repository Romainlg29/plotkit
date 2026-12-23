import { Chart, Tree } from '@plotkit/react'

const company = {
  name: 'Ada Morel\nDirector',
  children: [
    {
      name: 'Grace Lin\nEngineering',
      children: [
        { name: 'Tom Adler\nPlatform' },
        { name: 'Ines Costa\nMobile' },
        { name: 'Leo Brandt\nWeb' },
      ],
    },
    {
      name: 'Alan Petit\nProduct',
      children: [{ name: 'Mia Rossi\nDesign' }, { name: 'Omar Said\nResearch' }],
    },
    { name: 'Zoe Hart\nFinance' },
  ],
}

export default function Example() {
  return (
    // direction="right" puts the director on the left
    <Chart label="Who works with whom" margin={8}>
      <Tree data={company} />
    </Chart>
  )
}
