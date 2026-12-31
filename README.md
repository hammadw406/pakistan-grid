# The Morning Pakistan Switched Off

Graphs and the 2023 Pakistan blackout. CS210 Data Structures, National University of Technology, BS-AI 2025 (A).

Website: https://hammadw406.github.io/pakistan-grid/

On 23 January 2023 the power grid failed and nearly 220 million people lost electricity. This project models the grid as a graph of 15 nodes and 18 edges. It shows how one broken line can stop the whole country, and how 4 backup lines prevent the same failure.

## Group members

| Name | Roll number | Part |
|---|---|---|
| Waqar Ahmed | F25607101 | Opening and ending |
| M. Hammad | F25607151 | The problem |
| Abdul Rehman | F25607113 | Why a graph |
| Abid Haider | F25607121 | The operations |
| M. Umair | F25607105 | Why the grid fell |
| M. Abdullah | F25607141 | The fix |

Submitted to Ms. Attia Shabbir.

## What is in this repository

| Path | Contents |
|---|---|
| `grid.py` | The graph, BFS, critical nodes and failure simulation in Python |
| `show/` | The 3D presentation (TypeScript, React, Three.js) |
| `show/src/engine/` | The same graph in TypeScript, with its tests |
| `show/src/data/network.json` | The 15 nodes, 18 lines and 4 backup lines |
| `public/report/` | The project report |
| `public/files/` | The slides, and a single-file copy of `grid.py` |

## How to run

The Python model needs only Python 3:

    python grid.py

The website and 3D presentation need Node.js 20 or newer:

    npm install
    npm run dev

`npm test` runs the automated tests. `npm run build` writes the finished site to `dist`.

The Windows app is on the [Releases](https://github.com/hammadw406/pakistan-grid/releases) page. Unzip it and open `Pakistan Grid.exe`. It works without internet.

## Note

This is a simplified teaching model. The national totals come from [NEPRA's inquiry report](https://nepra.org.pk/publications/Reports/Jan%2023%20Blackout%20Report.pdf). The split between cities and most line limits are our own values.
