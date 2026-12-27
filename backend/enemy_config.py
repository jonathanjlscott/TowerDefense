NORMAL_SPEED_PX_PER_SECOND = 50.0
DEFAULT_BASE_DAMAGE = 1
DEFAULT_BASE_ATTACK_INTERVAL_SECONDS = 1.0
BOSS_BASE_ATTACK_DAMAGE = 5
HP_SCALE_PER_WAVE = 1.12
MAX_WAVE = 30
SPAWN_INTERVAL_SECONDS = 0.75
SWARM_SPAWN_INTERVAL_SECONDS = 0.12
GRUNT_COUNT_BASE = 8
GRUNT_COUNT_EVERY_WAVES = 2
UNIT_COUNT_BASE = 3
UNIT_COUNT_EVERY_WAVES = 3
SWARM_GROUPS_EVERY_WAVES = 6

ENEMY_TYPES: dict[str, dict[str, object]] = {
    "grunt": {"name": "Grunt",        "hp": 100,
"speed": 1.0, "armor": 0, "reward": 10, "introWave": 1, "ability": "Standard unit", "waveCountBase": GRUNT_COUNT_BASE, "waveCountEvery": GRUNT_COUNT_EVERY_WAVES},

    "runner": {"name": "Runner", "hp": 60, "speed": 2.0, "armor": 0, "reward": 12, "introWave": 4, "ability": "Fast movement", "waveCountBase": UNIT_COUNT_BASE, "waveCountEvery": UNIT_COUNT_EVERY_WAVES},

    "tank": {"name": "Tank", "hp": 400, "speed": 0.5, "armor": 10, "reward": 25, "introWave": 9, "ability": "Armour", "waveCountBase": UNIT_COUNT_BASE, "waveCountEvery": UNIT_COUNT_EVERY_WAVES},

    "swarm": {
        "name": "Swarm", "hp": 30, "speed": 1.5, "armor": 0, "reward": 5,
        "introWave": 6, "groupMin": 8, "groupMax": 15, "groupEveryWaves": SWARM_GROUPS_EVERY_WAVES, "ability": "Spawns in groups of 8–15",
    },
    "shield_bearer": {
        "name": "Shield Bearer", "hp": 200, "speed": 0.8, "armor": 5, "reward": 20,
        "introWave": 11, "shield": 100, "ability": "100-point shield", "waveCountBase": UNIT_COUNT_BASE, "waveCountEvery": UNIT_COUNT_EVERY_WAVES,
    },
    "regenerator": {
        "name": "Regenerator", "hp": 250, "speed": 0.9, "armor": 0, "reward": 25,
        "introWave": 14, "regenPerSecond": 5, "ability": "Regenerates 5 HP per second", "waveCountBase": UNIT_COUNT_BASE, "waveCountEvery": UNIT_COUNT_EVERY_WAVES,
    },
    "splitter": {
        "name": "Splitter", "hp": 180, "speed": 1.0, "armor": 0, "reward": 20,
        "introWave": 16, "splitChildren": 3, "ability": "Splits into 3 swarms when defeated", "waveCountBase": UNIT_COUNT_BASE, "waveCountEvery": UNIT_COUNT_EVERY_WAVES,
    },
    "ghost": {
        "name": "Ghost", "hp": 120, "speed": 1.3, "armor": 0, "reward": 20,
        "introWave": 19, "requiresDetection": True, "ability": "Cannot be targeted without detection", "waveCountBase": UNIT_COUNT_BASE, "waveCountEvery": UNIT_COUNT_EVERY_WAVES,
    },
    "healer": {
        "name": "Healer", "hp": 150, "speed": 0.8, "armor": 0, "reward": 30,
        "introWave": 21, "healPerSecond": 10, "healRadius": 120, "ability": "Heals nearby allies for 10 HP per second", "waveCountBase": UNIT_COUNT_BASE, "waveCountEvery": UNIT_COUNT_EVERY_WAVES,
    },
    "armoured_tank": {
        "name": "Armoured Tank", "hp": 800, "speed": 0.4, "armor": 25, "reward": 50,
        "introWave": 24, "ability": "Heavy armour", "waveCountBase": UNIT_COUNT_BASE, "waveCountEvery": UNIT_COUNT_EVERY_WAVES,
    },
    "teleporter": {
        "name": "Teleporter", "hp": 160, "speed": 1.1, "armor": 0, "reward": 35,
        "introWave": 26, "teleportInterval": 8, "teleportDistance": 160, "ability": "Jumps forward every 8 seconds", "waveCountBase": UNIT_COUNT_BASE, "waveCountEvery": UNIT_COUNT_EVERY_WAVES,
    },
    "boss": {
        "name": "Boss", "hp": 3000, "speed": 0.5, "armor": 15, "reward": 200,
        "introWave": 30, "summonInterval": 10, "summonCount": 5, "summonType": "grunt",
        "ability": "Summons 5 grunts every 10 seconds", "waveCountBase": 1, "waveCountEvery": 0,
    },
}


def enemy_catalogue() -> list[dict[str, object]]:
    """Return API-facing catalogue entries without exposing mutable definitions."""
    catalogue = []
    for enemy_id, definition in ENEMY_TYPES.items():
        entry = {
            "id": enemy_id,
            "baseAttackDamage": DEFAULT_BASE_DAMAGE,
            "baseAttackIntervalSeconds": DEFAULT_BASE_ATTACK_INTERVAL_SECONDS,
            "baseDamage": DEFAULT_BASE_DAMAGE,
            **definition,
        }
        if enemy_id == "boss":
            entry["baseAttackDamage"] = BOSS_BASE_ATTACK_DAMAGE
        catalogue.append(entry)
    return catalogue
