from backend.enemy_config import DEFAULT_BASE_DAMAGE, enemy_catalogue
from backend.tower_config import TOWER_TYPES

GAME_CONFIG: dict[str, object] = {
    "startingBaseHealth": 100,
    "startingCurrency": 500,
    "defaultBaseDamage": DEFAULT_BASE_DAMAGE,
    "enemies": enemy_catalogue(),
    "towers": [
        {
            "id": tower_id,
            **definition,
            "attackIntervalSeconds": 1 / float(definition["attacksPerSecond"]),
        }
        for tower_id, definition in TOWER_TYPES.items()
    ],
}
