from heapq import heappop, heappush
from random import Random

GRID_COLUMNS = 12
GRID_ROWS = 8
CELL_SIZE = 80
PATH_WIDTH = 48
SPRITE_SIZE = 32
MIN_ROUTE_CELLS = 14
MIN_WAVE_ROUTE_CELLS = 8

DIRECTIONS = ((1, 0), (-1, 0), (0, 1), (0, -1))


def generate_map(
    rng: Random | None = None,
    *,
    base_cell: tuple[int, int] | None = None,
    blocked_cells: set[tuple[int, int]] | None = None,
    minimum_route_cells: int = MIN_ROUTE_CELLS,
) -> dict[str, object]:
    """Generate a randomized route, keeping an optional base and tower cells clear."""
    rng = rng or Random()
    blocked = blocked_cells or set()
    target = base_cell or (rng.randrange(4, 8), rng.randrange(2, 6))
    edges = list(("left", "right", "top", "bottom"))
    rng.shuffle(edges)

    for edge in edges:
        if edge in ("left", "right"):
            column = 0 if edge == "left" else GRID_COLUMNS - 1
            starts = [(column, row) for row in range(GRID_ROWS) if (column, row) not in blocked]
        else:
            row = 0 if edge == "top" else GRID_ROWS - 1
            starts = [(column, row) for column in range(GRID_COLUMNS) if (column, row) not in blocked]
        rng.shuffle(starts)

        for start in starts:
            if start == target:
                continue
            route_cells = _find_route(start, target, rng, blocked)
            if route_cells is None:
                continue
            route_cells = _extend_route(route_cells, rng, minimum_route_cells, blocked)
            if len(route_cells) < minimum_route_cells:
                continue
            break
        else:
            continue
        break
    else:
        raise ValueError("Could not generate a route around the placed towers.")
    route_set = set(route_cells)
    build_cells = {
        (column + dx, row + dy)
        for column, row in route_cells
        for dx, dy in DIRECTIONS
        if 0 <= column + dx < GRID_COLUMNS
        and 0 <= row + dy < GRID_ROWS
        and (column + dx, row + dy) not in route_set
    }

    points = [_edge_point(edge, start)]
    points.extend(_cell_center(cell) for cell in route_cells)

    return {
        "width": GRID_COLUMNS * CELL_SIZE,
        "height": GRID_ROWS * CELL_SIZE,
        "cellSize": CELL_SIZE,
        "pathWidth": PATH_WIDTH,
        "spriteSize": SPRITE_SIZE,
        "pathLengthCells": len(route_cells),
        "startEdge": edge,
        "path": [{"x": x, "y": y} for x, y in points],
        "buildLocations": [
            {"x": (column + 0.5) * CELL_SIZE, "y": (row + 0.5) * CELL_SIZE}
            for column, row in sorted(build_cells, key=lambda cell: (cell[1], cell[0]))
        ],
        "base": {
            "x": (target[0] + 0.5) * CELL_SIZE,
            "y": (target[1] + 0.5) * CELL_SIZE,
            "size": CELL_SIZE,
        },
    }


def _find_route(
    start: tuple[int, int],
    target: tuple[int, int],
    rng: Random,
    blocked: set[tuple[int, int]],
) -> list[tuple[int, int]] | None:
    frontier = [(0.0, start)]
    previous: dict[tuple[int, int], tuple[int, int] | None] = {start: None}
    costs = {start: 0.0}

    while frontier:
        cost, cell = heappop(frontier)
        if cell == target:
            break
        if cost != costs[cell]:
            continue

        directions = list(DIRECTIONS)
        rng.shuffle(directions)
        for dx, dy in directions:
            neighbor = (cell[0] + dx, cell[1] + dy)
            if not (0 <= neighbor[0] < GRID_COLUMNS and 0 <= neighbor[1] < GRID_ROWS):
                continue
            if neighbor in blocked and neighbor != target:
                continue
            candidate = cost + rng.uniform(1.0, 1.8)
            if candidate < costs.get(neighbor, float("inf")):
                costs[neighbor] = candidate
                previous[neighbor] = cell
                heappush(frontier, (candidate, neighbor))

    if target not in previous:
        return None

    route = []
    cell: tuple[int, int] | None = target
    while cell is not None:
        route.append(cell)
        cell = previous[cell]
    route.reverse()
    return route


def _extend_route(
    route: list[tuple[int, int]],
    rng: Random,
    minimum_cells: int,
    blocked: set[tuple[int, int]],
) -> list[tuple[int, int]]:
    route = route.copy()
    while len(route) < minimum_cells:
        occupied = set(route)
        candidates = []
        for index, (first, second) in enumerate(zip(route, route[1:])):
            if first[0] != second[0]:
                offsets = ((0, -1), (0, 1))
            else:
                offsets = ((-1, 0), (1, 0))

            for dx, dy in offsets:
                detour_first = (first[0] + dx, first[1] + dy)
                detour_second = (second[0] + dx, second[1] + dy)
                if not all(
                    0 <= cell[0] < GRID_COLUMNS and 0 <= cell[1] < GRID_ROWS
                    for cell in (detour_first, detour_second)
                ):
                    continue
                if detour_first in occupied or detour_second in occupied:
                    continue
                if detour_first in blocked or detour_second in blocked:
                    continue
                candidates.append((index + 1, detour_first, detour_second))

        if not candidates:
            break

        index, detour_first, detour_second = rng.choice(candidates)
        route[index:index] = [detour_first, detour_second]

    return route


def _cell_center(cell: tuple[int, int]) -> tuple[float, float]:
    return ((cell[0] + 0.5) * CELL_SIZE, (cell[1] + 0.5) * CELL_SIZE)


def _edge_point(edge: str, start: tuple[int, int]) -> tuple[float, float]:
    column, row = start
    if edge == "left":
        return (0, (row + 0.5) * CELL_SIZE)
    if edge == "right":
        return (GRID_COLUMNS * CELL_SIZE, (row + 0.5) * CELL_SIZE)
    if edge == "top":
        return ((column + 0.5) * CELL_SIZE, 0)
    return ((column + 0.5) * CELL_SIZE, GRID_ROWS * CELL_SIZE)
