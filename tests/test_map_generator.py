import unittest
from random import Random

from backend.map_generator import (
    CELL_SIZE,
    GRID_COLUMNS,
    GRID_ROWS,
    MIN_ROUTE_CELLS,
    PATH_WIDTH,
    SPRITE_SIZE,
    generate_map,
)


class MapGeneratorTests(unittest.TestCase):
    def test_generated_route_is_orthogonal_and_does_not_revisit_cells(self):
        for seed in range(100):
            generated = generate_map(Random(seed))
            path = generated["path"]
            route_cells = [
                (round(point["x"] / CELL_SIZE - 0.5), round(point["y"] / CELL_SIZE - 0.5))
                for point in path[1:]
            ]

            self.assertEqual(len(route_cells), len(set(route_cells)))
            self.assertGreaterEqual(generated["pathLengthCells"], MIN_ROUTE_CELLS)
            self.assertEqual(generated["pathLengthCells"], len(route_cells))
            for first, second in zip(path, path[1:]):
                x_distance = abs(first["x"] - second["x"])
                y_distance = abs(first["y"] - second["y"])
                self.assertTrue(x_distance == 0 or y_distance == 0)
                self.assertLessEqual(x_distance + y_distance, CELL_SIZE)
            self.assertGreaterEqual(len(path), 2)

    def test_route_dimensions_support_sprite_and_adjacent_build_locations(self):
        generated = generate_map(Random(4))
        self.assertGreaterEqual(generated["pathWidth"], generated["spriteSize"])
        self.assertEqual(generated["width"], GRID_COLUMNS * CELL_SIZE)
        self.assertEqual(generated["height"], GRID_ROWS * CELL_SIZE)
        self.assertTrue(generated["buildLocations"])

        route_cells = {
            (round(point["x"] / CELL_SIZE - 0.5), round(point["y"] / CELL_SIZE - 0.5))
            for point in generated["path"][1:]
        }
        build_cells = {
            (round(site["x"] / CELL_SIZE - 0.5), round(site["y"] / CELL_SIZE - 0.5))
            for site in generated["buildLocations"]
        }
        self.assertFalse(route_cells & build_cells)
        self.assertTrue(all(
            any(abs(build_column - path_column) + abs(build_row - path_row) == 1
                for path_column, path_row in route_cells)
            for build_column, build_row in build_cells
        ))

    def test_generation_keeps_route_away_from_blocked_tower_footprints(self):
        blocked = {(column, row) for column in range(4, 7) for row in range(2, 5)}
        generated = generate_map(Random(29), base_cell=(9, 4), blocked_cells=blocked)
        route_cells = {
            (round(point["x"] / CELL_SIZE - 0.5), round(point["y"] / CELL_SIZE - 0.5))
            for point in generated["path"][1:]
        }
        self.assertFalse(route_cells & blocked)
        self.assertEqual(generated["base"]["x"], (9.5) * CELL_SIZE)

    def test_route_starts_at_selected_edge_and_ends_at_base(self):
        for seed in range(100):
            generated = generate_map(Random(seed))
            start = generated["path"][0]
            edge = generated["startEdge"]
            if edge == "left":
                self.assertEqual(start["x"], 0)
            elif edge == "right":
                self.assertEqual(start["x"], generated["width"])
            elif edge == "top":
                self.assertEqual(start["y"], 0)
            else:
                self.assertEqual(start["y"], generated["height"])

            self.assertEqual(generated["path"][-1]["x"], generated["base"]["x"])
            self.assertEqual(generated["path"][-1]["y"], generated["base"]["y"])


if __name__ == "__main__":
    unittest.main()
