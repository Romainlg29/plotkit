import { createRoot } from 'react-dom/client'

import { App } from './app/App.tsx'
import { findEntry } from './app/catalog.ts'
import { BuiltExample } from './app/Preview.tsx'

const parameters = new URLSearchParams(location.search)
const only = parameters.get('view') === 'chart' ? findEntry(parameters.get('example')) : null

// `&view=chart` shows the chart alone: for the browser checks, and to measure one
createRoot(document.querySelector('#root')!).render(
  only === null ? (
    <App />
  ) : (
    <div className="chart alone">
      <BuiltExample entry={only} />
    </div>
  ),
)
