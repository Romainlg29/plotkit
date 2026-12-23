import type { ReactNode } from 'react'

export const Card = ({ title, description, children }: { title: string; description: string; children: ReactNode }) => (
  <figure className="card">
    <figcaption>
      {title}
      <p>{description}</p>
    </figcaption>
    <div className="chart">{children}</div>
  </figure>
)
