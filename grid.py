"""
The Pakistan grid as a graph  -  the same network and rules as the 3D presentation.
Run:  python grid.py

NODES are power stations, grid stations and cities.  EDGES are transmission lines.
The national totals come from NEPRA's inquiry report (March 2023). The split
between cities and the line limits are our own simplified teaching values.
"""
import json
import math
from collections import deque
from pathlib import Path

DATA = json.loads((Path(__file__).parent / "show/src/data/network.json").read_text(encoding="utf8"))


class Grid:
    def __init__(self, backup=False):
        self.nodes = {n["id"]: n for n in DATA["nodes"]}
        self.edges = {}
        self.adj = {n: [] for n in self.nodes}          # the adjacency list
        for e in DATA["edges"] + (DATA["backup"] if backup else []):
            self.add_line(e)

    # ---- INSERT and DELETE -------------------------------------------------
    def add_line(self, e):
        self.edges[key(e["a"], e["b"])] = e
        self.adj[e["a"]].append(e["b"])
        self.adj[e["b"]].append(e["a"])

    def remove_line(self, a, b):
        self.edges.pop(key(a, b))
        self.adj[a].remove(b)
        self.adj[b].remove(a)

    def remove_node(self, n):
        for m in list(self.adj[n]):
            self.remove_line(n, m)
        del self.adj[n]

    # ---- TRAVERSE (breadth-first search), O(V + E) -------------------------
    def bfs(self, start, skip_dc=False):
        seen, order, queue = {start}, [start], deque([start])
        while queue:
            city = queue.popleft()
            for nxt in self.adj[city]:
                if skip_dc and "dc" in self.edges[key(city, nxt)]:
                    continue
                if nxt not in seen:             # a set, so this check is O(1)
                    seen.add(nxt)
                    order.append(nxt)
                    queue.append(nxt)
        return order

    def islands(self, skip_dc=False):
        found, seen = [], set()
        for n in self.adj:
            if n not in seen:
                part = self.bfs(n, skip_dc)
                seen.update(part)
                found.append(part)
        return found

    # ---- FIND CRITICAL POINTS ----------------------------------------------
    def critical_points(self):
        """Nodes whose removal splits the network. Simple version, O(V * (V + E))."""
        before, result = len(self.islands()), []
        for n in list(self.adj):
            rest = [m for m in self.adj if m != n]
            seen, parts = {n}, 0
            for s in rest:
                if s in seen:
                    continue
                parts += 1
                seen.add(s)
                queue = deque([s])
                while queue:
                    for v in self.adj[queue.popleft()]:
                        if v not in seen:
                            seen.add(v)
                            queue.append(v)
            if parts > before:
                result.append(n)
        return result

    # ---- LOAD ON EVERY LINE -------------------------------------------------
    def flows(self):
        """Power uses every route at once, and takes more of the shorter ones."""
        flow = {}
        for part in self.islands():
            supply = sum(self.nodes[n]["gen"] for n in part)
            demand = sum(self.nodes[n]["load"] for n in part)
            scale = demand / supply if supply else 0
            push = {n: self.nodes[n]["gen"] * scale - self.nodes[n]["load"] for n in part}
            ac_parts = [p for p in self.islands(skip_dc=True) if p[0] in part]
            for k, e in self.edges.items():
                if "dc" in e and e["a"] in part:
                    side = next(p for p in ac_parts if e["a"] in p)
                    # the direct line sends a fixed amount, unless it is the only link left
                    f = e["dc"] if e["b"] in side else sum(push[n] for n in side)
                    flow[k] = f
                    push[e["a"]] -= f
                    push[e["b"]] += f
            for p in ac_parts:
                angle = self._solve(p, push)
                for k, e in self.edges.items():
                    if "dc" not in e and e["a"] in p:
                        flow[k] = (angle[e["a"]] - angle[e["b"]]) / self._length(e)
        return flow

    def _length(self, e):
        a, b = self.nodes[e["a"]], self.nodes[e["b"]]
        return math.hypot((a["lon"] - b["lon"]) * 0.866, a["lat"] - b["lat"])

    def _solve(self, part, push):
        idx = {n: i for i, n in enumerate(part[1:])}
        size = len(idx)
        m = [[0.0] * size + [push[n]] for n in part[1:]]
        for e in self.edges.values():
            if "dc" in e or e["a"] not in part:
                continue
            w, i, j = 1 / self._length(e), idx.get(e["a"]), idx.get(e["b"])
            if i is not None: m[i][i] += w
            if j is not None: m[j][j] += w
            if i is not None and j is not None:
                m[i][j] -= w
                m[j][i] -= w
        for c in range(size):
            p = max(range(c, size), key=lambda r: abs(m[r][c]))
            m[c], m[p] = m[p], m[c]
            for r in range(size):
                if r != c:
                    f = m[r][c] / m[c][c]
                    m[r] = [x - f * y for x, y in zip(m[r], m[c])]
        angle = {part[0]: 0.0}
        for n, i in idx.items():
            angle[n] = m[i][size] / m[i][i]
        return angle

    # ---- THE CASCADE ---------------------------------------------------------
    def cascade(self):
        """Repeat until nothing changes:
        1. an island whose supply and demand are too far apart goes dark
        2. every line carrying more than its limit switches off"""
        rounds = []
        while True:
            dark, tripped = [], []
            for part in self.islands():
                s = sum(self.nodes[n]["gen"] for n in part)
                d = sum(self.nodes[n]["load"] for n in part)
                if s == 0 or d == 0 or abs(s - d) / max(s, d) > DATA["maxMismatch"]:
                    dark += part
            for n in dark:
                self.remove_node(n)
            if not dark:
                for k, f in self.flows().items():
                    if abs(f) > self.edges[k]["cap"]:
                        tripped.append((k, round(abs(f)), self.edges[k]["cap"]))
                for k, _, _ in tripped:
                    self.remove_line(*k)
            if not dark and not tripped:
                return rounds
            rounds.append({"dark": sorted(dark), "tripped": tripped})


def key(a, b):
    return (a, b) if a < b else (b, a)


def run(backup, line=None, node=None):
    g = Grid(backup)
    if line: g.remove_line(*line)
    if node: g.remove_node(node)
    rounds = g.cascade()
    return g, rounds


if __name__ == "__main__":
    for backup in (False, True):
        print("\n=== WITH BACKUP LINES ===" if backup else "=== OUR MODEL, NO BACKUP LINES ===")
        g = Grid(backup)
        print("BFS from Karachi:", " > ".join(g.bfs("karachi")))
        print("Critical points:", ", ".join(g.critical_points()) or "none")
        g, rounds = run(backup, line=("guddu", "multan"))
        print("The Guddu-Multan road fails:")
        for i, r in enumerate(rounds, 1):
            for (a, b), f, cap in r["tripped"]:
                print(f"  round {i}: {a}-{b} overloads ({f} MW, limit {cap}) and switches off")
            if r["dark"]:
                print(f"  round {i}: dark -> {', '.join(r['dark'])}")
        print(f"  still powered: {len(g.adj)} of {len(DATA['nodes'])}")
