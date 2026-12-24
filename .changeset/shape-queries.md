---
'@plotkit/core': minor
'@plotkit/three': minor
'@plotkit/react': minor
---

`findInside` of a `SampleSeries` or a `PointSeries` gives the points inside a shape, in the values of the data and without a chart: `BoxShape`, `SphereShape`, `CircleShape`, `PolygonShape`, or one of your own. An index, which charts make by themselves, makes pointing at one of a million scattered points far faster; `buildIndex` makes it for your own queries. A lasso in a 3D plot no longer selects points beyond its walls, and `plot.hit` numbers the points of a 3D stream as its series does, as in a flat plot.
