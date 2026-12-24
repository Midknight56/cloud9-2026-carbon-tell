"""Agent and ability names must read as the game writes them."""

import unittest

from analysis.names import label


class Names(unittest.TestCase):
    def test_a_plain_name_gets_capitals_and_spaces(self):
        self.assertEqual(label("fade"), "Fade")
        self.assertEqual(label("dark-cover"), "Dark Cover")

    def test_names_that_the_game_writes_in_its_own_way(self):
        self.assertEqual(label("kay/o"), "KAY/O")
        self.assertEqual(label("zero-point"), "ZERO/point")
        self.assertEqual(label("frag-ment"), "FRAG/ment")
        self.assertEqual(label("hunter's-fury"), "Hunter's Fury")
        self.assertEqual(label("light-speed"), "Lightspeed")
        self.assertEqual(label("from-the-shadows"), "From the Shadows")
        self.assertEqual(label("pick-me-up"), "Pick-me-up")

    def test_no_name_gives_an_empty_text(self):
        self.assertEqual(label(None), "")


if __name__ == "__main__":
    unittest.main()
