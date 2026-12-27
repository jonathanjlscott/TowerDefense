import unittest
from random import Random

from backend.enemy_config import ENEMY_TYPES, HP_SCALE_PER_WAVE, MAX_WAVE
from backend.game_session import GameSession


class EnemySystemTests(unittest.TestCase):
    def setUp(self):
        self.game = GameSession(Random(9))

    def test_catalogue_contains_every_requested_enemy_and_stats(self):
        self.assertEqual(
            set(ENEMY_TYPES),
            {
                "grunt", "runner", "tank", "swarm", "shield_bearer", "regenerator",
                "splitter", "ghost", "healer", "armoured_tank", "teleporter", "boss",
            },
        )
        expected = {
            "grunt": (100, 1.0, 0, 10),
            "runner": (60, 2.0, 0, 12),
            "tank": (400, 0.5, 10, 25),
            "swarm": (30, 1.5, 0, 5),
            "shield_bearer": (200, 0.8, 5, 20),
            "regenerator": (250, 0.9, 0, 25),
            "splitter": (180, 1.0, 0, 20),
            "ghost": (120, 1.3, 0, 20),
            "healer": (150, 0.8, 0, 30),
            "armoured_tank": (800, 0.4, 25, 50),
            "teleporter": (160, 1.1, 0, 35),
            "boss": (3000, 0.5, 15, 200),
        }
        for enemy_id, (hp, speed, armor, reward) in expected.items():
            with self.subTest(enemy=enemy_id):
                definition = ENEMY_TYPES[enemy_id]
                self.assertEqual(definition["hp"], hp)
                self.assertEqual(definition["speed"], speed)
                self.assertEqual(definition["armor"], armor)
                self.assertEqual(definition["reward"], reward)

    def test_damage_armour_shields_and_non_positive_hits(self):
        tank = self.game._spawn_enemy("tank")
        self.assertEqual(self.game.apply_damage(tank, 0), 0)
        self.assertEqual(self.game.apply_damage(tank, -5), 0)
        self.assertEqual(self.game.apply_damage(tank, 7), 1)
        self.assertEqual(tank.hp, 399)
        self.assertEqual(self.game.apply_damage(tank, 50, armor_piercing=True), 50)
        self.assertEqual(tank.hp, 349)

        shield_bearer = self.game._spawn_enemy("shield_bearer")
        self.assertEqual(self.game.apply_damage(shield_bearer, 20), 15)
        self.assertEqual(shield_bearer.shield, 85)
        self.assertEqual(shield_bearer.hp, 200)
        self.assertEqual(self.game.apply_damage(shield_bearer, 100), 95)
        self.assertEqual(shield_bearer.shield, 0)
        self.assertEqual(shield_bearer.hp, 190)

    def test_ghost_requires_an_explicit_tower_detection_capability(self):
        ghost = self.game._spawn_enemy("ghost")
        self.assertFalse(self.game.can_target(ghost))
        self.assertFalse(self.game.can_target(ghost, {"canDetectGhost": False}))
        self.assertTrue(self.game.can_target(ghost, {"canDetectGhost": True}))
        self.assertTrue(self.game.can_target(self.game._spawn_enemy("grunt")))

        self.game.enemies = [ghost]
        self.game.phase = "running"
        progress = ghost.route_progress
        self.game.tick(0.2)
        self.assertGreater(ghost.route_progress, progress)
        self.assertEqual(self.game.status()["enemies"], [])

    def test_regeneration_and_healing_use_elapsed_seconds_and_cap_at_maximum(self):
        regenerator = self.game._spawn_enemy("regenerator")
        regenerator.hp = 240
        healer = self.game._spawn_enemy("healer", route_progress=500)
        ally = self.game._spawn_enemy("grunt", route_progress=510)
        ally.hp = 90
        self.game.enemies = [regenerator, healer, ally]
        self.game.phase = "running"
        self.game.tick(0.2)
        self.assertAlmostEqual(regenerator.hp, 241)
        self.assertAlmostEqual(ally.hp, 92)

        regenerator.hp = regenerator.max_hp
        ally.hp = ally.max_hp - 0.5
        self.game.tick(0.2)
        self.assertEqual(regenerator.hp, regenerator.max_hp)
        self.assertEqual(ally.hp, ally.max_hp)

    def test_splitter_rewards_once_and_children_are_non_recursive_and_rewardless(self):
        splitter = self.game._spawn_enemy("splitter")
        splitter.hp = 1
        starting_currency = self.game.currency
        self.assertEqual(self.game.apply_damage(splitter, 10), 1)
        self.assertEqual(self.game.currency, starting_currency + 20)
        children = [enemy for enemy in self.game.enemies if enemy is not splitter]
        self.assertEqual(len(children), 3)
        self.assertTrue(all(child.type_id == "swarm" for child in children))
        self.assertTrue(all(not child.rewardable and not child.can_split for child in children))
        self.assertEqual(self.game.apply_damage(splitter, 10), 0)
        self.assertEqual(self.game.currency, starting_currency + 20)

    def test_split_children_keep_wave_active_until_they_are_resolved(self):
        splitter = self.game._spawn_enemy("splitter")
        splitter.hp = 1
        self.game.enemies = [splitter]
        self.game.wave = 16
        self.game.phase = "running"
        self.game.apply_damage(splitter, 1)
        self.game.tick(0.1)
        self.assertEqual(self.game.phase, "running")
        children = list(self.game.enemies)
        self.assertEqual(len(children), 3)
        for child in children:
            self.game.apply_damage(child, 100)
        self.game.tick(0.1)
        self.assertEqual(self.game.phase, "wave_complete")

    def test_boss_summons_count_as_active_wave_enemies(self):
        boss = self.game._spawn_enemy("boss")
        self.game.enemies = [boss]
        self.game.phase = "running"
        for _ in range(40):
            self.game.tick(0.25)
        summons = [enemy for enemy in self.game.enemies if enemy is not boss]
        self.assertEqual(len(summons), 5)
        self.assertTrue(all(enemy.type_id == "grunt" and not enemy.rewardable for enemy in summons))
        self.assertTrue(all(enemy.max_hp == ENEMY_TYPES["grunt"]["hp"] for enemy in summons))
        starting_currency = self.game.currency
        self.game.apply_damage(summons[0], 1000)
        self.assertEqual(self.game.currency, starting_currency)
        self.game.apply_damage(boss, 5000)
        self.game.tick(0.1)
        self.assertEqual(self.game.phase, "running")
        self.assertEqual(self.game.currency, starting_currency + boss.reward)

    def test_stun_stops_movement_for_elapsed_duration(self):
        enemy = self.game._spawn_enemy("grunt")
        self.game.enemies = [enemy]
        self.game.phase = "running"
        self.game.apply_stun(enemy, 0.5)
        self.game.tick(0.4)
        self.assertEqual(enemy.route_progress, 0)
        self.game.tick(0.2)
        self.assertAlmostEqual(enemy.route_progress, 5)

    def test_slow_uses_elapsed_seconds_and_expires_without_stacking_forever(self):
        enemy = self.game._spawn_enemy("grunt")
        self.game.enemies = [enemy]
        self.game.phase = "running"
        self.game.apply_slow(enemy, 50, 1)
        self.game.tick(0.2)
        self.assertAlmostEqual(enemy.route_progress, 5)
        for _ in range(4):
            self.game.tick(0.2)
        progress_at_expiration = enemy.route_progress
        self.game.tick(0.2)
        self.assertAlmostEqual(enemy.route_progress - progress_at_expiration, 10)

    def test_teleporter_jumps_forward_along_winding_route_without_passing_goal(self):
        teleporter = self.game._spawn_enemy("teleporter")
        self.game.enemies = [teleporter]
        self.game.phase = "running"
        start_progress = teleporter.route_progress
        for _ in range(32):
            self.game.tick(0.25)
        self.assertGreater(teleporter.route_progress - start_progress, 300)
        expected_lifecycle = (
            "attackingBase"
            if teleporter.route_progress >= self.game._route_length()
            else "moving"
        )
        self.assertEqual(teleporter.lifecycle, expected_lifecycle)
        self.assertLessEqual(teleporter.route_progress, self.game._route_length())
        expected_position = self.game._point_at_progress(teleporter.route_progress)
        self.assertAlmostEqual(teleporter.x, expected_position[0])
        self.assertAlmostEqual(teleporter.y, expected_position[1])

    def test_enemy_spawns_at_path_entrance_and_respects_configured_interval(self):
        self.game.start_wave()
        self.game.tick(0.05)
        first = self.game.enemies[0]
        self.assertEqual((first.x, first.y), (self.game.game_map["path"][0]["x"], self.game.game_map["path"][0]["y"]))
        self.assertEqual(first.waypoint_index, 0)
        self.assertEqual(len(self.game.enemies), 1)
        self.game.tick(0.69)
        self.assertEqual(len(self.game.enemies), 1)
        self.game.tick(0.02)
        self.assertEqual(len(self.game.enemies), 2)

    def test_enemy_reaches_base_then_attacks_on_intervals_while_targetable(self):
        enemy = self.game._spawn_enemy("grunt", route_progress=self.game._route_length() - 1)
        self.game.enemies = [enemy]
        self.game.phase = "running"
        starting_currency = self.game.currency
        starting_health = self.game.base_health
        self.game.tick(0.05)
        self.assertEqual(enemy.lifecycle, "attackingBase")
        self.assertTrue(self.game.can_target(enemy))
        self.assertEqual(self.game.base_health, starting_health)
        self.assertEqual(self.game.currency, starting_currency)
        self.game.tick(0.95)
        self.assertEqual(self.game.base_health, starting_health)
        self.game.tick(0.1)
        self.assertEqual(self.game.base_health, starting_health - 1)
        self.assertEqual(enemy.lifecycle, "attackingBase")

    def test_enemy_carries_movement_across_bends_and_tracks_current_waypoint(self):
        self.game.game_map["path"] = [
            {"x": 0, "y": 0},
            {"x": 10, "y": 0},
            {"x": 10, "y": 10},
            {"x": 20, "y": 10},
        ]
        enemy = self.game._spawn_enemy("grunt")
        self.game.enemies = [enemy]
        self.game.phase = "running"

        self.game.tick(0.3)
        self.assertAlmostEqual(enemy.route_progress, 15)
        self.assertAlmostEqual(enemy.x, 10)
        self.assertAlmostEqual(enemy.y, 5)
        self.assertEqual(enemy.waypoint_index, 1)

        self.game.tick(0.3)
        self.assertAlmostEqual(enemy.route_progress, 30)
        self.assertEqual((enemy.x, enemy.y), (20, 10))
        self.assertEqual(enemy.waypoint_index, 3)
        self.assertEqual(enemy.lifecycle, "attackingBase")

    def test_base_health_clamps_and_game_over_triggers_once(self):
        enemy = self.game._spawn_enemy("boss", route_progress=self.game._route_length())
        enemy.lifecycle = "attackingBase"
        self.game.enemies = [enemy]
        self.game.phase = "running"
        self.game.base_health = 3
        self.game.tick(10)
        self.assertEqual(self.game.base_health, 0)
        self.assertEqual(self.game.phase, "lost")
        game_over_events = self.game.events.count("The base has fallen")
        self.game.tick(10)
        self.assertEqual(self.game.events.count("The base has fallen"), game_over_events)

    def test_pause_freezes_spawning_enemy_movement_and_base_attack_timers(self):
        self.game.start_wave()
        self.game.tick(0.05)
        enemy = self.game.enemies[0]
        enemy.lifecycle = "attackingBase"
        self.game.set_paused(True)
        before = (len(self.game.spawn_queue), enemy.route_progress, enemy.base_attack_elapsed, self.game.base_health)
        self.game.tick(5)
        after = (len(self.game.spawn_queue), enemy.route_progress, enemy.base_attack_elapsed, self.game.base_health)
        self.assertEqual(after, before)
        self.game.set_paused(False)
        self.game.tick(1)
        self.assertEqual(self.game.base_health, before[3] - 1)

    def test_hp_scaling_is_base_at_introduction_and_scales_once_after(self):
        first_appearance = self.game._build_wave_queue(19)
        ghost_hp_at_intro = next(hp for enemy_id, hp in first_appearance if enemy_id == "ghost")
        later_wave = self.game._build_wave_queue(20)
        ghost_hp_later = next(hp for enemy_id, hp in later_wave if enemy_id == "ghost")
        self.assertEqual(ghost_hp_at_intro, ENEMY_TYPES["ghost"]["hp"])
        self.assertEqual(ghost_hp_later, round(ENEMY_TYPES["ghost"]["hp"] * HP_SCALE_PER_WAVE))

    def test_enemy_introduction_waves_match_the_configured_schedule(self):
        expected = {
            "grunt": 1, "runner": 4, "swarm": 6, "tank": 9,
            "shield_bearer": 11, "regenerator": 14, "splitter": 16,
            "ghost": 19, "healer": 21, "armoured_tank": 24,
            "teleporter": 26, "boss": 30,
        }
        self.assertEqual({enemy_id: data["introWave"] for enemy_id, data in ENEMY_TYPES.items()}, expected)

    def test_wave_introductions_mix_prior_units_and_swarm_group_bounds(self):
        wave_one = self.game._build_wave_queue(1)
        self.assertEqual(len(wave_one), 8)
        self.assertTrue(all(enemy_id == "grunt" for enemy_id, _ in wave_one))

        wave_three = {enemy_id for enemy_id, _ in self.game._build_wave_queue(3)}
        self.assertEqual(wave_three, {"grunt"})
        self.assertEqual(len(self.game._build_wave_queue(3)), 9)

        wave_four = [enemy_id for enemy_id, _ in self.game._build_wave_queue(4)]
        self.assertEqual(wave_four.count("grunt"), 9)
        self.assertEqual(wave_four.count("runner"), 3)

        wave_six = [enemy_id for enemy_id, _ in self.game._build_wave_queue(6)]
        self.assertIn("grunt", wave_six)
        self.assertIn("runner", wave_six)
        self.assertIn("swarm", wave_six)
        self.assertGreaterEqual(wave_six.count("swarm"), ENEMY_TYPES["swarm"]["groupMin"])
        self.assertLessEqual(wave_six.count("swarm"), ENEMY_TYPES["swarm"]["groupMax"])

    def test_wave_completion_waits_for_all_queued_spawns_and_active_enemies(self):
        self.game.start_wave()
        self.game.tick(0.25)
        self.assertEqual(self.game.phase, "running")
        self.assertGreater(len(self.game.spawn_queue), 0)
        self.assertGreater(len(self.game.enemies), 0)

    def test_next_wave_randomizes_route_preserves_base_and_resets_towers_and_currency(self):
        tower_site = next(
            site for site in self.game.game_map["buildLocations"]
            if self.game._distance_to_route(float(site["x"]), float(site["y"])) >= 42
            and ((float(site["x"]) - self.game.game_map["base"]["x"]) ** 2
                 + (float(site["y"]) - self.game.game_map["base"]["y"]) ** 2) ** 0.5 >= 58
        )
        self.game.place_tower("basic", float(tower_site["x"]), float(tower_site["y"]))
        previous_path = self.game.game_map["path"]
        previous_base = self.game.game_map["base"].copy()
        self.game.currency = 17
        self.game.base_health = 12
        self.game.wave = 1
        self.game.phase = "wave_complete"

        self.game.start_wave()

        self.assertNotEqual(self.game.game_map["path"], previous_path)
        self.assertEqual(self.game.game_map["base"], previous_base)
        self.assertFalse(self.game.towers)
        self.assertEqual(self.game.currency, 500)
        self.assertEqual(self.game.base_health, 100)

    def test_next_wave_clears_all_placed_towers(self):
        self.game.currency = 10000
        for site in self.game.game_map["buildLocations"]:
            try:
                self.game.place_tower("basic", float(site["x"]), float(site["y"]))
            except ValueError:
                continue
            if len(self.game.towers) == 10:
                break
        self.assertEqual(len(self.game.towers), 10)
        previous_path = self.game.game_map["path"]
        self.game.wave = 1
        self.game.phase = "wave_complete"

        self.game.start_wave()

        self.assertNotEqual(self.game.game_map["path"], previous_path)
        self.assertFalse(self.game.towers)
        self.assertEqual(self.game.currency, 500)

    def test_game_can_start_next_wave_and_caps_at_final_wave(self):
        self.game.wave = MAX_WAVE - 1
        self.game.phase = "wave_complete"
        self.game.start_wave()
        self.assertEqual(self.game.wave, MAX_WAVE)
        self.game.spawn_queue.clear()
        self.game.enemies.clear()
        self.game.phase = "running"
        self.game.tick(0.1)
        self.assertEqual(self.game.phase, "won")

    def test_new_game_resets_map_and_session_state(self):
        previous_path = self.game.game_map["path"]
        self.game.wave = 4
        self.game.currency = 12
        self.game.base_health = 1
        self.game.start_wave()
        self.game.new_game()
        self.assertNotEqual(self.game.game_map["path"], previous_path)
        self.assertEqual(self.game.wave, 0)
        self.assertEqual(self.game.currency, 500)
        self.assertEqual(self.game.base_health, 100)
        self.assertEqual(self.game.phase, "ready")
        self.assertFalse(self.game.enemies)


if __name__ == "__main__":
    unittest.main()
