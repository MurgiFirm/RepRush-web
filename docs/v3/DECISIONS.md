# Decisions

Small rulings made while building, newest last. The big ones are in PLAN.md section 4.

| # | Decision | Why |
|---|---|---|
| 1 | Squad copies live in `F:/Work/RepRush-v3/{main,a,b,c,d,e}`; packages are hard-linked from `main` | One install instead of six; saves about 3.6 GB |
| 2 | The design source keeps its folder name, `docs/brand-anime/round-3/build/`, with a `.gitignore` exception | Its scripts use relative paths and keep working |
| 3 | The PWA files `next build` generates are no longer tracked | Every build renamed them, so every squad would clash. The deploy script builds its own |
| 4 | No lint step in the checks | The repo has never had an ESLint config; adding one would flag old code we are replacing |
| 5 | The dev login uses the plain button | Its glass button belongs to the look being replaced |
