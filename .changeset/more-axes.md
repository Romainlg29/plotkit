---
'@plotkit/core': minor
'@plotkit/three': minor
'@plotkit/react': minor
---

More axes. `createBusinessTimeScale` leaves out weekends, nights and holidays, so that prices follow each other without holes. `createTimeScale` takes a time zone by its name, such as `'Europe/Paris'`, as well as `'local'` and `'utc'`. `createSymmetricLogarithmicScale` is a logarithmic scale that goes through zero, to negative values.
