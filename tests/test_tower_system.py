import unittest
from random import Random

from backend.game_session import GameSession
from backend.tower_config import TOWER_TYPES


class TowerSystemTests(unittest.TestCase):
    def setUp(self):
        self.game = GameSession(Random(12))

    def find_valid_site(self):
        definition = TOWER_TYPES["basic"]
        for site in self.game.game_map["buildLocations"]:
            x, y = float(site["x"]), float(site["y"])
            if self.game._distance_to_route(x, y) < self.game.game_map["pathWidth"] / 2 + definition["footprintRadius"]:
                continue
            base = self.game.game_map["base"]
            if ((x - base["x"]) ** 2 + (y - base["y"]) ** 2) ** 0.5 < base["size"] / 2 + definition["footprintRadius"]:
                continue
            return x, y
        self.fail("Generated map has no usable build site")

    def set_deterministic_combat_map(self, tower_id="basic"):
        self.game.game_map["path"] = [
            {"x": 0, "y": 320},
            {"x": 800, "y": 320},
        ]
        self.game.game_map["buildLocations"] = [
            {"x": 400, "y": 240},
            {"x": 600, "y": 240},
        ]
        self.game.game_map["base"] = {"x": 800, "y": 320, "size": 80}
        return self.game.place_tower(tower_id, 400, 240)

    def test_tower_catalogue_contains_expected_unlock_schedule_and_map_units(self):
        catalogue = self.game.tower_catalogue()
        self.assertEqual(len(catalogue), 6)
        towers = {tower["id"]: tower for tower in catalogue}
        expected_unlocks = {
            "basic": 1,
            "rapid": 4,
            "cannon": 9,
            "splash": 12,
            "detector": 18,
            "piercing": 23,
        }
        self.assertEqual({tower_id: tower["unlockWave"] for tower_id, tower in towers.items()}, expected_unlocks)
        basic = towers["basic"]
        self.assertEqual(basic["id"], "basic")
        self.assertEqual(basic["cost"], 50)
        self.assertEqual(basic["damage"], 20)
        self.assertEqual(basic["attacksPerSecond"], 1.0)
        self.assertEqual(basic["attackIntervalSeconds"], 1.0)
        self.assertEqual(basic["rangeUnits"], 3.0)
        self.assertEqual(basic["rangePixels"], 240)
        self.assertEqual(towers["rapid"]["damage"], 8)
        self.assertEqual(towers["cannon"]["damage"], 80)
        self.assertEqual(towers["splash"]["splashRadiusPixels"], 80)
        self.assertTrue(towers["detector"]["canDetectGhost"])
        self.assertTrue(towers["piercing"]["armorPiercing"])

    def test_unlock_progression_is_inclusive_and_restarts_at_wave_one(self):
        expected = {
            1: {"basic"},
            3: {"basic"},
            4: {"basic", "rapid"},
            9: {"basic", "rapid", "cannon"},
            12: {"basic", "rapid", "cannon", "splash"},
            18: {"basic", "rapid", "cannon", "splash", "detector"},
            23: {"basic", "rapid", "cannon", "splash", "detector", "piercing"},
        }
        for wave, unlocked in expected.items():
            with self.subTest(wave=wave):
                self.game.wave = wave
                actual = {
                    tower["id"]
                    for tower in self.game.tower_catalogue()
                    if self.game.current_wave >= tower["unlockWave"]
                }
                self.assertEqual(actual, unlocked)

        self.game.wave = 23
        self.game.new_game()
        self.assertEqual(self.game.current_wave, 1)
        self.assertEqual(
            {tower["id"] for tower in self.game.tower_catalogue() if self.game.current_wave >= tower["unlockWave"]},
            {"basic"},
        )

    def test_locked_tower_purchase_is_rejected_and_multiple_thresholds_unlock(self):
        x, y = self.find_valid_site()
        initial_currency = self.game.currency
        with self.assertRaisesRegex(ValueError, "unlocks at wave 4"):
            self.game.place_tower("rapid", x, y)
        self.assertEqual(self.game.currency, initial_currency)
        self.assertEqual(self.game.towers, [])

        self.game.wave = 23
        unlocked_ids = {
            tower["id"]
            for tower in self.game.tower_catalogue()
            if self.game.current_wave >= tower["unlockWave"]
        }
        self.assertEqual(len(unlocked_ids), 6)
        self.game.place_tower("rapid", x, y)
        self.assertEqual(self.game.currency, initial_currency - 80)
        self.assertEqual(len(self.game.towers), 1)

    def test_unlocked_but_unaffordable_tower_is_rejected_without_charging(self):
        self.game.wave = 4
        self.game.currency = 79
        x, y = self.find_valid_site()
        with self.assertRaisesRegex(ValueError, "Not enough currency"):
            self.game.place_tower("rapid", x, y)
        self.assertEqual(self.game.currency, 79)
        self.assertEqual(self.game.towers, [])
        self.game.currency = 80
        self.game.place_tower("rapid", x, y)
        self.assertEqual(self.game.currency, 0)
        self.assertEqual(self.game.towers[0].type_id, "rapid")

    def test_valid_placement_deducts_once_and_new_game_clears_towers(self):
        x, y = self.find_valid_site()
        initial_currency = self.game.currency
        tower = self.game.place_tower("basic", x, y)
        self.assertEqual(self.game.currency, initial_currency - 50)
        self.assertEqual(len(self.game.towers), 1)
        self.assertEqual(tower.id, "tower-1")
        self.assertEqual(self.game.status()["towers"][0]["rangePixels"], 240)

        self.game.new_game()
        self.assertEqual(self.game.towers, [])
        self.assertEqual(self.game.currency, 500)

    def test_invalid_or_unaffordable_placement_does_not_charge_or_create(self):
        initial_currency = self.game.currency
        with self.assertRaisesRegex(ValueError, "open build site"):
            self.game.place_tower("basic", 400, 400)
        with self.assertRaisesRegex(ValueError, "unlocks at wave 4"):
            self.game.place_tower("rapid", 400, 320)
        self.assertEqual(self.game.currency, initial_currency)
        self.assertEqual(self.game.towers, [])

        self.game.currency = 49
        x, y = self.find_valid_site()
        with self.assertRaisesRegex(ValueError, "Not enough currency"):
            self.game.place_tower("basic", x, y)
        self.assertEqual(self.game.currency, 49)
        self.assertEqual(self.game.towers, [])

    def test_towers_cannot_occupy_route_base_or_an_existing_footprint(self):
        self.set_deterministic_combat_map()
        currency_after_first = self.game.currency
        for x, y in ((400, 320), (0, 320), (800, 320), (400, 240)):
            with self.subTest(position=(x, y)):
                with self.assertRaises(ValueError):
                    self.game.place_tower("basic", x, y)
        self.assertEqual(self.game.currency, currency_after_first)
        self.assertEqual(len(self.game.towers), 1)

    def test_towers_cannot_be_placed_close_enough_for_models_to_overlap(self):
        self.set_deterministic_combat_map()
        self.game.game_map["buildLocations"].append({"x": 440, "y": 240})
        currency_after_first = self.game.currency

        with self.assertRaisesRegex(ValueError, "already occupied"):
            self.game.place_tower("basic", 440, 240)

        self.assertEqual(self.game.currency, currency_after_first)
        self.assertEqual(len(self.game.towers), 1)

    def test_tower_targets_furthest_enemy_in_range_at_elapsed_attack_rate(self):
        self.set_deterministic_combat_map()
        nearer = self.game._spawn_enemy("grunt", route_progress=200)
        furthest = self.game._spawn_enemy("grunt", route_progress=400)
        outside = self.game._spawn_enemy("grunt", route_progress=700)
        nearer.x, nearer.y = 400, 320
        furthest.x, furthest.y = 430, 320
        outside.x, outside.y = 650, 320
        self.game.enemies = [nearer, furthest, outside]
        self.game.phase = "running"

        self.game.tick(0.95)
        self.assertEqual(furthest.hp, 100)
        self.game.tick(0.05)
        self.assertEqual(furthest.hp, 80)
        self.assertEqual(nearer.hp, 100)
        self.assertEqual(outside.hp, 100)
        self.assertEqual(self.game.towers[0].target_id, furthest.id)

    def test_attack_uses_enemy_damage_and_rewards_exactly_once(self):
        self.set_deterministic_combat_map()
        enemy = self.game._spawn_enemy("grunt", route_progress=200)
        enemy.x, enemy.y = 400, 320
        enemy.hp = 20
        self.game.enemies = [enemy]
        self.game.phase = "running"
        initial_currency = self.game.currency

        self.game.tick(1)
        self.assertEqual(self.game.currency, initial_currency + enemy.reward)
        self.assertEqual(self.game.enemies, [])
        self.assertEqual(self.game.phase, "wave_complete")
        shot = self.game.status()["shots"][-1]
        self.assertEqual(shot["towerId"], "tower-1")
        self.assertEqual(shot["targetId"], enemy.id)
        self.assertEqual(shot["hitIds"], [enemy.id])

    def test_basic_tower_damage_respects_enemy_armour_and_shields(self):
        self.set_deterministic_combat_map()
        tank = self.game._spawn_enemy("tank", route_progress=200)
        bearer = self.game._spawn_enemy("shield_bearer", route_progress=400)
        tank.x, tank.y = 400, 240
        bearer.x, bearer.y = 400, 240
        tank.lifecycle = "attackingBase"
        bearer.lifecycle = "attackingBase"
        self.game.enemies = [bearer]
        self.game.phase = "running"

        self.game.tick(1)
        self.assertEqual(bearer.shield, 85)
        self.assertEqual(bearer.hp, 200)

        self.game.enemies = [tank]
        self.game.towers[0].cooldown_elapsed = 0
        self.game.tick(1)
        self.assertEqual(tank.hp, 390)

    def test_towers_cannot_target_undetected_ghosts_and_include_base_attackers(self):
        self.set_deterministic_combat_map()
        ghost = self.game._spawn_enemy("ghost", route_progress=200)
        ghost.x, ghost.y = 400, 320
        ghost.lifecycle = "attackingBase"
        self.game.enemies = [ghost]
        self.game.phase = "running"
        self.game.tick(1)
        self.assertEqual(ghost.hp, 120)

        attacker = self.game._spawn_enemy("grunt", route_progress=200)
        attacker.x, attacker.y = 400, 320
        attacker.lifecycle = "attackingBase"
        self.game.enemies = [attacker]
        self.game.towers[0].cooldown_elapsed = 0
        self.game.tick(1)
        self.assertEqual(attacker.hp, 80)

    def test_detector_targets_ghosts_and_piercing_tower_bypasses_armour(self):
        self.game.wave = 18
        self.set_deterministic_combat_map("detector")
        ghost = self.game._spawn_enemy("ghost", route_progress=200)
        ghost.x, ghost.y = 400, 240
        ghost.lifecycle = "attackingBase"
        self.game.enemies = [ghost]
        self.game.phase = "running"
        self.game.tick(1)
        self.assertEqual(ghost.hp, 108)
        self.assertEqual(self.game.status()["enemies"][0]["typeId"], "ghost")

        self.game.new_game()
        self.game.wave = 23
        self.set_deterministic_combat_map("piercing")
        tank = self.game._spawn_enemy("tank", route_progress=200)
        tank.x, tank.y = 400, 240
        tank.lifecycle = "attackingBase"
        self.game.enemies = [tank]
        self.game.phase = "running"
        self.game.tick(1)
        self.assertEqual(tank.hp, 355)

    def test_splash_tower_hits_each_valid_enemy_in_the_blast_once(self):
        self.game.wave = 12
        self.set_deterministic_combat_map("splash")
        primary = self.game._spawn_enemy("grunt", route_progress=200)
        secondary = self.game._spawn_enemy("grunt", route_progress=100)
        outside = self.game._spawn_enemy("grunt", route_progress=400)
        primary.x, primary.y = 400, 240
        secondary.x, secondary.y = 450, 240
        outside.x, outside.y = 650, 240
        primary.lifecycle = secondary.lifecycle = outside.lifecycle = "attackingBase"
        self.game.enemies = [primary, secondary, outside]
        self.game.phase = "running"

        self.game.tick(1.25)
        self.assertEqual(primary.hp, 70)
        self.assertEqual(secondary.hp, 70)
        self.assertEqual(outside.hp, 100)

    def test_towers_do_not_fire_after_base_health_reaches_zero(self):
        self.set_deterministic_combat_map()
        boss = self.game._spawn_enemy("boss", route_progress=200)
        boss.x, boss.y = 400, 240
        boss.lifecycle = "attackingBase"
        self.game.enemies = [boss]
        self.game.phase = "running"
        self.game.base_health = 1

        self.game.tick(1)
        self.assertEqual(self.game.phase, "lost")
        self.assertEqual(boss.hp, boss.max_hp)

    def test_pause_freezes_attack_cooldown_and_rejects_placement(self):
        self.set_deterministic_combat_map()
        enemy = self.game._spawn_enemy("grunt", route_progress=200)
        enemy.x, enemy.y = 400, 320
        self.game.enemies = [enemy]
        self.game.phase = "running"
        self.game.set_paused(True)
        with self.assertRaisesRegex(ValueError, "paused"):
            self.game.place_tower("basic", 600, 240)
        self.game.tick(2)
        self.assertEqual(enemy.hp, 100)
        self.assertEqual(self.game.towers[0].cooldown_elapsed, 0)
        self.game.set_paused(False)
        self.game.tick(1)
        self.assertEqual(enemy.hp, 80)


if __name__ == "__main__":
    unittest.main()
