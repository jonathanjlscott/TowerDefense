import unittest

from backend.game_config import GAME_CONFIG


class GameConfigTests(unittest.TestCase):
    def test_starting_resources_match_initial_game_status(self):
        self.assertEqual(GAME_CONFIG["startingBaseHealth"], 100)
        self.assertEqual(GAME_CONFIG["startingCurrency"], 500)

    def test_enemy_roster_contains_combat_and_economy_stats(self):
        enemies = GAME_CONFIG["enemies"]
        self.assertEqual(len(enemies), 12)
        for enemy in enemies:
            with self.subTest(enemy=enemy["id"]):
                self.assertGreater(enemy["hp"], 0)
                self.assertGreater(enemy["speed"], 0)
                self.assertGreaterEqual(enemy["armor"], 0)
                self.assertGreater(enemy["baseDamage"], 0)
                self.assertGreater(enemy["reward"], 0)

    def test_basic_tower_configuration_contains_purchase_and_combat_stats(self):
        towers = {tower["id"]: tower for tower in GAME_CONFIG["towers"]}
        self.assertEqual(set(towers), {"basic", "rapid", "cannon", "splash", "detector", "piercing"})
        tower = towers["basic"]
        self.assertEqual(tower["cost"], 50)
        self.assertEqual(tower["damage"], 20)
        self.assertEqual(tower["attacksPerSecond"], 1.0)
        self.assertEqual(tower["attackIntervalSeconds"], 1.0)
        self.assertEqual(tower["rangeUnits"], 3.0)
        self.assertEqual(GAME_CONFIG["defaultBaseDamage"], 1)


if __name__ == "__main__":
    unittest.main()
