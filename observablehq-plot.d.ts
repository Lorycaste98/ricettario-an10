// @observablehq/plot ha i tipi in src/index.d.ts ma il suo "exports" non li dichiara: con
// moduleResolution "bundler" TypeScript non li trova. Il modulo resta senza tipi qui e i tipi veri
// arrivano da `lib/plot-types.ts` (StatsCharts fa il cast dell'import).
declare module "@observablehq/plot";
