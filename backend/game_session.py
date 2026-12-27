from dataclasses import dataclass, field
from math import hypot
from random import Random
from typing import Any

from backend.enemy_config import (
    DEFAULT_BASE_ATTACK_INTERVAL_SECONDS,
    DEFAULT_BASE_DAMAGE,
    ENEMY_TYPES,
    HP_SCALE_PER_WAVE,
    MAX_WAVE,
    NORMAL_SPEED_PX_PER_SECOND,
    SPAWN_INTERVAL_SECONDS,
    SWARM_SPAWN_INTERVAL_SECONDS,
)
from backend.game_config import GAME_CONFIG
from backend.map_generator import generate_map
from backend.tower_config import TOWER_TYPES, tower_catalogue


@dataclass
class Enemy:
    id: str
    type_id: str
    hp: float
    max_hp: float
    speed: float
    armor: float
    reward: int
    route_progress: float
    waypoint_index: int
    x: float
    y: float
    shield: float = 0
    max_shield: float = 0
    rewardable: bool = True
    can_split: bool = True
    active: bool = True
    lifecycle: str = "moving"
    base_attack_elapsed: float = 0
    stunned_until: float = 0
    slow_until: float = 0
    slow_multiplier: float = 1
    ability_elapsed: float = 0


@dataclass
class Tower:
    id: str
    type_id: str
    x: float
    y: float
    cooldown_elapsed: float = 0
    target_id: str | None = None


@dataclass
class GameSession:
    rng: Random = field(default_factory=Random)
    game_map: dict[str, Any] = field(init=False)
    enemies: list[Enemy] = field(default_factory=list)
    towers: list[Tower] = field(default_factory=list)
    wave: int = 0
    phase: str = "ready"
    paused: bool = False
    base_health: int = 100
    currency: int = 500
    spawn_queue: list[tuple[str, int]] = field(default_factory=list)
    spawn_elapsed: float = 0
    next_spawn_in: float = 0
    elapsed_game_time: float = 0
    next_enemy_number: int = 1
    next_tower_number: int = 1
    next_shot_number: int = 1
    shot_events: list[dict[str, Any]] = field(default_factory=list)
    events: list[str] = field(default_factory=list)

    def __post_init__(self) -> None:
        self.new_game()

    def new_game(self) -> None:
        self.game_map = generate_map(self.rng)
        self.enemies.clear()
        self.towers.clear()
        self.wave = 0
        self.phase = "ready"
        self.paused = False
        self.base_health = int(GAME_CONFIG["startingBaseHealth"])
        self.currency = int(GAME_CONFIG["startingCurrency"])
        self.spawn_queue.clear()
        self.spawn_elapsed = 0
        self.next_spawn_in = 0
        self.elapsed_game_time = 0
        self.next_enemy_number = 1
        self.next_tower_number = 1
        self.shot_events.clear()
        self.events = []

    def start_wave(self) -> None:
        if self.phase == "running":
            raise ValueError("The current wave is still in progress.")
        if self.phase in ("won", "lost"):
            raise ValueError("Start a new game before starting another wave.")
        if self.wave >= MAX_WAVE:
            self.phase = "won"
            return

        if self.phase == "wave_complete" and self.wave > 0:
            base = self.game_map["base"]
            cell_size = int(self.game_map["cellSize"])
            base_cell = (
                round(float(base["x"]) / cell_size - 0.5),
                round(float(base["y"]) / cell_size - 0.5),
            )
            self.game_map = generate_map(self.rng, base_cell=base_cell)
            self.towers.clear()
            self.currency = int(GAME_CONFIG["startingCurrency"])

        self.base_health = int(GAME_CONFIG["startingBaseHealth"])
        self.wave += 1
        self.spawn_queue = self._build_wave_queue(self.wave)
        self.spawn_elapsed = 0
        self.next_spawn_in = 0
        self.phase = "running"
        self.paused = False
        self.events = [f"Wave {self.wave} started"]

    def set_paused(self, paused: bool) -> None:
        if self.phase in ("won", "lost", "ready", "wave_complete"):
            if paused:
                raise ValueError("The game can only be paused during a running wave.")
            return
        self.paused = paused
        self._record_event("Game paused" if paused else "Game resumed")

    def tick(self, elapsed_seconds: float) -> None:
        if elapsed_seconds <= 0 or self.phase != "running" or self.paused:
            return
        remaining_time = elapsed_seconds
        while remaining_time > 0 and self.phase == "running":
            step = min(remaining_time, 0.05)
            step_start_time = self.elapsed_game_time
            self.elapsed_game_time += step
            self._update_enemy_abilities(step)
            self._move_enemies(step, step_start_time)
            self._spawn_queued_enemies(step)
            self._update_towers(step)
            remaining_time -= step
            for enemy in self.enemies:
                if enemy.lifecycle == "dead":
                    enemy.lifecycle = "removed"
            self.enemies = [enemy for enemy in self.enemies if enemy.lifecycle != "removed"]

            if self.base_health <= 0:
                self.base_health = 0
                self.phase = "lost"
                self.paused = False
                self.spawn_queue.clear()
                self._record_event("The base has fallen")
            elif not self.spawn_queue and not self.enemies:
                self.phase = "won" if self.wave >= MAX_WAVE else "wave_complete"
                self._record_event("All waves cleared" if self.phase == "won" else f"Wave {self.wave} cleared")

    @property
    def current_wave(self) -> int:
        # Before the first wave starts, the shop is already at its wave-one state.
        return max(1, self.wave)

    def tower_catalogue(self) -> list[dict[str, object]]:
        return tower_catalogue(int(self.game_map["cellSize"]))

    def place_tower(self, tower_id: str, x: float, y: float) -> Tower:
        definition = TOWER_TYPES.get(tower_id)
        if definition is None:
            raise ValueError("Unknown tower type.")
        if self.current_wave < int(definition["unlockWave"]):
            raise ValueError(f"{definition['name']} unlocks at wave {definition['unlockWave']}.")
        if self.phase in ("won", "lost") or self.paused:
            raise ValueError("Towers cannot be placed while the game is paused or over.")
        if self.phase not in ("ready", "running", "wave_complete"):
            raise ValueError("Towers cannot be placed in the current game state.")

        cost = int(definition["cost"])
        if self.currency < cost:
            raise ValueError("Not enough currency for this tower.")

        if not (0 <= x <= float(self.game_map["width"]) and 0 <= y <= float(self.game_map["height"])):
            raise ValueError("Choose a build site inside the map.")
        tolerance = min(24.0, float(self.game_map["cellSize"]) * 0.3)
        site = min(
            self.game_map["buildLocations"],
            key=lambda location: hypot(float(location["x"]) - x, float(location["y"]) - y),
            default=None,
        )
        if site is None or hypot(float(site["x"]) - x, float(site["y"]) - y) > tolerance:
            raise ValueError("Choose an open build site beside the route.")
        tower_x, tower_y = float(site["x"]), float(site["y"])
        footprint = float(definition["footprintRadius"])

        if self._distance_to_route(tower_x, tower_y) < float(self.game_map["pathWidth"]) / 2 + footprint:
            raise ValueError("Towers must stay clear of the enemy route and spawn.")
        base = self.game_map["base"]
        if hypot(tower_x - float(base["x"]), tower_y - float(base["y"])) < float(base["size"]) / 2 + footprint:
            raise ValueError("Towers must stay clear of the base.")
        for placed in self.towers:
            other_footprint = float(TOWER_TYPES[placed.type_id]["footprintRadius"])
            if hypot(tower_x - placed.x, tower_y - placed.y) < footprint + other_footprint:
                raise ValueError("That build site is already occupied.")

        tower = Tower(
            id=f"tower-{self.next_tower_number}",
            type_id=tower_id,
            x=tower_x,
            y=tower_y,
        )
        self.currency -= cost
        self.next_tower_number += 1
        self.towers.append(tower)
        self._record_event(f"{definition['name']} placed")
        return tower

    def apply_damage(self, enemy: Enemy, incoming_damage: float, *, armor_piercing: bool = False) -> float:
        """Armor reduces shield damage first and then health damage; absorbed damage is reported."""
        if enemy.lifecycle in ("dead", "removed") or incoming_damage <= 0:
            return 0
        damage = incoming_damage if armor_piercing else max(1, incoming_damage - enemy.armor)
        damage = min(damage, enemy.shield + enemy.hp)
        shield_damage = min(enemy.shield, damage)
        enemy.shield -= shield_damage
        health_damage = min(enemy.hp, damage - shield_damage)
        enemy.hp -= health_damage
        if enemy.hp <= 0:
            self._resolve_enemy(enemy, defeated=True)
        return shield_damage + health_damage

    def apply_slow(self, enemy: Enemy, slow_percent: float, duration_seconds: float) -> None:
        if enemy.lifecycle in ("dead", "removed") or duration_seconds <= 0 or slow_percent <= 0:
            return
        multiplier = 1 - min(slow_percent, 100) / 100
        if self.elapsed_game_time >= enemy.slow_until:
            enemy.slow_multiplier = multiplier
        else:
            enemy.slow_multiplier = min(enemy.slow_multiplier, multiplier)
        enemy.slow_until = max(enemy.slow_until, self.elapsed_game_time + duration_seconds)

    def apply_stun(self, enemy: Enemy, duration_seconds: float) -> None:
        if enemy.lifecycle in ("dead", "removed") or duration_seconds <= 0:
            return
        enemy.stunned_until = max(enemy.stunned_until, self.elapsed_game_time + duration_seconds)

    def can_target(self, enemy: Enemy, tower_capabilities: dict[str, Any] | None = None) -> bool:
        if not enemy.active:
            return False
        if enemy.lifecycle in ("dead", "removed"):
            return False
        definition = ENEMY_TYPES[enemy.type_id]
        if definition.get("requiresDetection"):
            return bool((tower_capabilities or {}).get("canDetectGhost", False))
        return True

    def status(self) -> dict[str, Any]:
        visible_enemies = []
        has_ghost_detector = any(
            bool(TOWER_TYPES[tower.type_id].get("canDetectGhost")) for tower in self.towers
        )
        for enemy in self.enemies:
            if enemy.lifecycle in ("dead", "removed"):
                continue
            definition = ENEMY_TYPES[enemy.type_id]
            if definition.get("requiresDetection") and not has_ghost_detector:
                continue
            visible_enemies.append({
                "id": enemy.id,
                "typeId": enemy.type_id,
                "name": definition["name"],
                "x": round(enemy.x, 2),
                "y": round(enemy.y, 2),
                "hp": round(enemy.hp, 2),
                "maxHp": enemy.max_hp,
                "shield": round(enemy.shield, 2),
                "maxShield": enemy.max_shield,
                "healRadius": definition.get("healRadius", 0),
                "speed": enemy.speed,
                "armor": enemy.armor,
                "waveProgress": round(enemy.route_progress, 2),
                "waypointIndex": enemy.waypoint_index,
                "lifecycle": enemy.lifecycle,
                "stunned": self.elapsed_game_time < enemy.stunned_until,
                "baseAttackDamage": definition.get("baseAttackDamage", DEFAULT_BASE_DAMAGE),
                "baseAttackIntervalSeconds": definition.get(
                    "baseAttackIntervalSeconds", DEFAULT_BASE_ATTACK_INTERVAL_SECONDS
                ),
                "isSummoned": not enemy.rewardable,
                "canSplit": enemy.can_split,
            })

        return {
            "status": self.phase,
            "paused": self.paused,
            "baseHealth": self.base_health,
            "currency": self.currency,
            "wave": self.current_wave,
            "maxWave": MAX_WAVE,
            "enemies": visible_enemies,
            "towers": [
                {
                    "id": tower.id,
                    "typeId": tower.type_id,
                    "name": TOWER_TYPES[tower.type_id]["name"],
                    "x": tower.x,
                    "y": tower.y,
                    "footprintRadius": float(TOWER_TYPES[tower.type_id]["footprintRadius"]),
                    "rangePixels": self._tower_range_pixels(tower),
                    "targetId": tower.target_id,
                }
                for tower in self.towers
            ],
            "shots": list(self.shot_events),
            "pendingSpawns": len(self.spawn_queue),
            "recentEvents": self.events[-5:],
        }

    def _build_wave_queue(self, wave: int) -> list[tuple[str, int]]:
        wave_groups: list[tuple[str, int]] = []
        for enemy_id, definition in ENEMY_TYPES.items():
            introduction_wave = int(definition["introWave"])
            if wave < introduction_wave:
                continue
            waves_since_introduction = wave - introduction_wave
            if "groupMin" in definition:
                group_count = 1 + waves_since_introduction // int(definition["groupEveryWaves"])
                wave_groups.extend(
                    (enemy_id, self.rng.randint(int(definition["groupMin"]), int(definition["groupMax"])))
                    for _ in range(group_count)
                )
                continue

            count_every = int(definition["waveCountEvery"])
            count = int(definition["waveCountBase"])
            if count_every > 0:
                count += waves_since_introduction // count_every
            wave_groups.append((enemy_id, count))

        self.rng.shuffle(wave_groups)
        queue = []
        for enemy_id, count in wave_groups:
            definition = ENEMY_TYPES[enemy_id]
            waves_since_introduction = wave - int(definition["introWave"])
            scaled_hp = round(float(definition["hp"]) * HP_SCALE_PER_WAVE**waves_since_introduction)
            queue.extend((enemy_id, scaled_hp) for _ in range(count))
        return queue

    def _spawn_queued_enemies(self, elapsed_seconds: float) -> None:
        self.spawn_elapsed += elapsed_seconds
        while self.spawn_queue and self.spawn_elapsed + 1e-9 >= self.next_spawn_in:
            enemy_id, scaled_hp = self.spawn_queue.pop(0)
            self._spawn_enemy(enemy_id, scaled_hp=scaled_hp)
            self.spawn_elapsed = max(0, self.spawn_elapsed - self.next_spawn_in)
            self.next_spawn_in = (
                SWARM_SPAWN_INTERVAL_SECONDS if enemy_id == "swarm" else SPAWN_INTERVAL_SECONDS
            )
            if self.spawn_elapsed < self.next_spawn_in:
                break

    def _spawn_enemy(
        self,
        enemy_id: str,
        *,
        scaled_hp: float | None = None,
        route_progress: float = 0,
        rewardable: bool = True,
        can_split: bool = True,
    ) -> Enemy:
        definition = ENEMY_TYPES[enemy_id]
        hp = float(definition["hp"] if scaled_hp is None else scaled_hp)
        x, y = self._point_at_progress(route_progress)
        shield = float(definition.get("shield", 0))
        enemy = Enemy(
            id=f"enemy-{self.next_enemy_number}",
            type_id=enemy_id,
            hp=hp,
            max_hp=hp,
            speed=float(definition["speed"]),
            armor=float(definition["armor"]),
            reward=int(definition["reward"]),
            route_progress=route_progress,
            waypoint_index=self._waypoint_index_at_progress(route_progress),
            x=x,
            y=y,
            shield=shield,
            max_shield=shield,
            rewardable=rewardable,
            can_split=can_split,
        )
        self.next_enemy_number += 1
        self.enemies.append(enemy)
        return enemy

    def _update_towers(self, elapsed_seconds: float) -> None:
        if self.base_health <= 0 or self.phase in ("won", "lost"):
            return
        for tower in self.towers:
            definition = TOWER_TYPES[tower.type_id]
            attack_interval = 1 / float(definition["attacksPerSecond"])
            tower.cooldown_elapsed += elapsed_seconds
            tower.target_id = None
            attack_range = self._tower_range_pixels(tower)
            capabilities = {"canDetectGhost": bool(definition.get("canDetectGhost", False))}
            targets = [
                enemy
                for enemy in self.enemies
                if self.can_target(enemy, capabilities)
                and hypot(enemy.x - tower.x, enemy.y - tower.y) <= attack_range
            ]
            if not targets or tower.cooldown_elapsed + 1e-9 < attack_interval:
                continue

            target = max(targets, key=lambda enemy: (enemy.route_progress, enemy.id))
            tower.target_id = target.id
            tower.cooldown_elapsed = max(0, tower.cooldown_elapsed - attack_interval)
            splash_radius = float(definition.get("splashRadiusUnits", 0)) * float(self.game_map["cellSize"])
            hit_targets = [
                enemy
                for enemy in self.enemies
                if self.can_target(enemy, capabilities)
                and (
                    enemy is target
                    or (splash_radius > 0 and hypot(enemy.x - target.x, enemy.y - target.y) <= splash_radius)
                )
            ]
            shot = {
                "id": self.next_shot_number,
                "towerId": tower.id,
                "targetId": target.id,
                "fromX": tower.x,
                "fromY": tower.y,
                "toX": target.x,
                "toY": target.y,
                "hitIds": [enemy.id for enemy in hit_targets],
            }
            self.next_shot_number += 1
            self.shot_events.append(shot)
            del self.shot_events[:-24]
            for enemy in hit_targets:
                self.apply_damage(
                    enemy,
                    float(definition["damage"]),
                    armor_piercing=bool(definition.get("armorPiercing", False)),
                )
            if not self.can_target(target, capabilities):
                tower.target_id = None
            self._record_event(f"{definition['name']} hit {ENEMY_TYPES[target.type_id]['name']}")

    def _tower_range_pixels(self, tower: Tower) -> float:
        return float(TOWER_TYPES[tower.type_id]["rangeUnits"]) * float(self.game_map["cellSize"])

    def _update_enemy_abilities(self, elapsed_seconds: float) -> None:
        active_enemies = [enemy for enemy in self.enemies if enemy.lifecycle not in ("dead", "removed")]
        for enemy in active_enemies:
            definition = ENEMY_TYPES[enemy.type_id]
            regen_rate = float(definition.get("regenPerSecond", 0))
            enemy.hp = min(enemy.max_hp, enemy.hp + regen_rate * elapsed_seconds)

            summon_interval = float(definition.get("summonInterval", 0))
            if summon_interval:
                enemy.ability_elapsed += elapsed_seconds
                while enemy.ability_elapsed + 1e-9 >= summon_interval:
                    enemy.ability_elapsed -= summon_interval
                    for _ in range(int(definition["summonCount"])):
                        self._spawn_enemy(
                            str(definition["summonType"]),
                            route_progress=enemy.route_progress,
                            rewardable=False,
                            can_split=False,
                        )
                    self._record_event(f"{definition['name']} summoned reinforcements")

            heal_rate = float(definition.get("healPerSecond", 0))
            if heal_rate:
                radius = float(definition["healRadius"])
                for ally in active_enemies:
                    if ally is enemy or hypot(ally.x - enemy.x, ally.y - enemy.y) > radius:
                        continue
                    ally.hp = min(ally.max_hp, ally.hp + heal_rate * elapsed_seconds)

    def _move_enemies(self, elapsed_seconds: float, step_start_time: float) -> None:
        for enemy in list(self.enemies):
            if enemy.lifecycle in ("dead", "removed"):
                continue
            definition = ENEMY_TYPES[enemy.type_id]
            if enemy.lifecycle == "attackingBase":
                enemy.base_attack_elapsed += elapsed_seconds
                attack_interval = float(definition.get("baseAttackIntervalSeconds", DEFAULT_BASE_ATTACK_INTERVAL_SECONDS))
                attack_damage = int(definition.get("baseAttackDamage", DEFAULT_BASE_DAMAGE))
                while enemy.base_attack_elapsed + 1e-9 >= attack_interval and self.base_health > 0:
                    enemy.base_attack_elapsed = max(0, enemy.base_attack_elapsed - attack_interval)
                    self.base_health = max(0, self.base_health - attack_damage)
                    self._record_event(f"{definition['name']} attacked the base")
                continue

            step_end_time = step_start_time + elapsed_seconds
            if step_end_time <= enemy.stunned_until:
                continue
            movement_start_time = max(step_start_time, enemy.stunned_until)
            movement_seconds = step_end_time - movement_start_time
            if movement_seconds <= 0:
                continue

            teleport_interval = float(definition.get("teleportInterval", 0))
            if teleport_interval:
                enemy.ability_elapsed += movement_seconds
                while enemy.ability_elapsed + 1e-9 >= teleport_interval:
                    enemy.ability_elapsed -= teleport_interval
                    enemy.route_progress = min(
                        self._route_length(),
                        enemy.route_progress + float(definition["teleportDistance"]),
                    )
                    self._record_event(f"{definition['name']} teleported forward")

            slow_until = enemy.slow_until
            slowed_seconds = max(0, min(step_end_time, slow_until) - movement_start_time)
            normal_seconds = movement_seconds - slowed_seconds
            travel_seconds = slowed_seconds * enemy.slow_multiplier + normal_seconds
            travel = NORMAL_SPEED_PX_PER_SECOND * enemy.speed * travel_seconds
            enemy.route_progress = min(self._route_length(), enemy.route_progress + travel)
            enemy.x, enemy.y = self._point_at_progress(enemy.route_progress)
            enemy.waypoint_index = self._waypoint_index_at_progress(enemy.route_progress)
            if enemy.route_progress >= self._route_length():
                enemy.lifecycle = "attackingBase"
                enemy.base_attack_elapsed = 0
                self._record_event(f"{definition['name']} reached the base")

    def _resolve_enemy(self, enemy: Enemy, *, defeated: bool) -> None:
        if enemy.lifecycle in ("dead", "removed"):
            return
        enemy.active = False
        enemy.lifecycle = "dead"
        if not defeated:
            self._record_event(f"{ENEMY_TYPES[enemy.type_id]['name']} was removed")
            return

        if enemy.rewardable:
            self.currency += enemy.reward
            self._record_event(f"{ENEMY_TYPES[enemy.type_id]['name']} defeated: +{enemy.reward} gold")
        if enemy.can_split:
            split_count = int(ENEMY_TYPES[enemy.type_id].get("splitChildren", 0))
            for _ in range(split_count):
                self._spawn_enemy(
                    "swarm",
                    route_progress=enemy.route_progress,
                    rewardable=False,
                    can_split=False,
                )
            if split_count:
                self._record_event(f"{ENEMY_TYPES[enemy.type_id]['name']} split into {split_count} swarms")

    def _record_event(self, message: str) -> None:
        self.events.append(message)
        del self.events[:-12]

    def _distance_to_route(self, x: float, y: float) -> float:
        minimum_distance = float("inf")
        points = self.game_map["path"]
        for first, second in zip(points, points[1:]):
            start_x, start_y = float(first["x"]), float(first["y"])
            delta_x = float(second["x"]) - start_x
            delta_y = float(second["y"]) - start_y
            segment_length_squared = delta_x * delta_x + delta_y * delta_y
            if segment_length_squared == 0:
                closest_x, closest_y = start_x, start_y
            else:
                fraction = max(0, min(1, ((x - start_x) * delta_x + (y - start_y) * delta_y) / segment_length_squared))
                closest_x = start_x + fraction * delta_x
                closest_y = start_y + fraction * delta_y
            minimum_distance = min(minimum_distance, hypot(x - closest_x, y - closest_y))
        return minimum_distance

    def _route_length(self) -> float:
        points = self.game_map["path"]
        return sum(
            hypot(float(second["x"]) - float(first["x"]), float(second["y"]) - float(first["y"]))
            for first, second in zip(points, points[1:])
        )

    def _waypoint_index_at_progress(self, progress: float) -> int:
        remaining = max(0, progress)
        points = self.game_map["path"]
        for index, (first, second) in enumerate(zip(points, points[1:])):
            segment_length = hypot(
                float(second["x"]) - float(first["x"]),
                float(second["y"]) - float(first["y"]),
            )
            if remaining < segment_length:
                return index
            remaining -= segment_length
        return len(points) - 1

    def _point_at_progress(self, progress: float) -> tuple[float, float]:
        points = self.game_map["path"]
        remaining = max(0, progress)
        for first, second in zip(points, points[1:]):
            start_x, start_y = float(first["x"]), float(first["y"])
            end_x, end_y = float(second["x"]), float(second["y"])
            segment_length = hypot(end_x - start_x, end_y - start_y)
            if remaining <= segment_length:
                if segment_length == 0:
                    return start_x, start_y
                fraction = remaining / segment_length
                return start_x + (end_x - start_x) * fraction, start_y + (end_y - start_y) * fraction
            remaining -= segment_length
        final = points[-1]
        return float(final["x"]), float(final["y"])
