TOWER_TYPES: dict[str, dict[str, object]] = {
    "basic": {
        "name": "Basic Tower",
        "cost": 50,
        "damage": 20,
        "attacksPerSecond": 1.0,
        "rangeUnits": 3.0,
        "unlockWave": 1,
        "targeting": "furthest",
        "footprintRadius": 24,
        "role": "Reliable general-purpose tower",
    },
    "rapid": {
        "name": "Rapid Tower",
        "cost": 80,
        "damage": 8,
        "attacksPerSecond": 4.0,
        "rangeUnits": 2.5,
        "unlockWave": 4,
        "targeting": "furthest",
        "footprintRadius": 24,
        "role": "Fast fire against runners",
    },
    "cannon": {
        "name": "Cannon",
        "cost": 120,
        "damage": 80,
        "attacksPerSecond": 0.5,
        "rangeUnits": 3.5,
        "unlockWave": 9,
        "targeting": "furthest",
        "footprintRadius": 24,
        "role": "Heavy single-target damage",
    },
    "splash": {
        "name": "Splash Tower",
        "cost": 150,
        "damage": 30,
        "attacksPerSecond": 0.8,
        "rangeUnits": 3.0,
        "unlockWave": 12,
        "targeting": "furthest",
        "footprintRadius": 24,
        "splashRadiusUnits": 1.0,
        "role": "Area damage against clustered enemies",
    },
    "detector": {
        "name": "Detector Tower",
        "cost": 100,
        "damage": 12,
        "attacksPerSecond": 1.5,
        "rangeUnits": 3.0,
        "unlockWave": 18,
        "targeting": "furthest",
        "footprintRadius": 24,
        "canDetectGhost": True,
        "role": "Can detect and target ghosts",
    },
    "piercing": {
        "name": "Piercing Tower",
        "cost": 180,
        "damage": 45,
        "attacksPerSecond": 1.0,
        "rangeUnits": 3.0,
        "unlockWave": 23,
        "targeting": "furthest",
        "footprintRadius": 24,
        "armorPiercing": True,
        "role": "Ignores enemy armour",
    },
}


def tower_catalogue(cell_size: int) -> list[dict[str, object]]:
    return [
        {
            "id": tower_id,
            **definition,
            "rangePixels": float(definition["rangeUnits"]) * cell_size,
            "attackIntervalSeconds": 1 / float(definition["attacksPerSecond"]),
            **(
                {"splashRadiusPixels": float(definition["splashRadiusUnits"]) * cell_size}
                if "splashRadiusUnits" in definition
                else {}
            ),
        }
        for tower_id, definition in TOWER_TYPES.items()
    ]
