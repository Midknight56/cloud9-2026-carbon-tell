"""The 12 by 12 grid and its half-cell shift check."""

import unittest

from analysis.origins import axis, grid, sensitive, tally


class GridTests(unittest.TestCase):
    def test_edges(self):
        self.assertEqual(axis(0), 0)
        self.assertEqual(axis(1), 11)
        self.assertEqual(axis(0.5), 6)
        with self.assertRaises(ValueError):
            axis(1.01)
        with self.assertRaises(ValueError):
            axis(-0.01)

    def test_grid_counts_and_tally_order(self):
        points = [[0.51, 0.52], [0.52, 0.53], [0.05, 0.05]]
        counts = grid(points)
        self.assertEqual(counts[(6, 6)], 2)
        self.assertEqual(counts[(0, 0)], 1)
        self.assertEqual(tally(points), [[0, 0, 1], [6, 6, 2]])

    def test_half_cell_shift_moves_a_border_point(self):
        point = [[0.51, 0.51]]
        self.assertEqual(list(grid(point, 0.5, 0.5)), [(5, 5)])

    def test_sensitive_needs_a_team_origin(self):
        with self.assertRaises(ValueError):
            sensitive([], [], (0, 0))

    def test_sensitive_reports_a_lost_lead(self):
        team = [[0.51, 0.51]] * 3 + [[0.49, 0.49]] * 3
        peer = [[0.1, 0.1]] * 6
        results, lost, unstable = sensitive(team, peer, (6, 6))
        self.assertEqual(len(results), 9)
        self.assertTrue(lost)
        self.assertTrue(unstable)


if __name__ == "__main__":
    unittest.main()
