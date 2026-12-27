# Product Requirements Document (PRD)

## Document Information

- **Product:** Tower Defense
- **Version:** 1.0
- **Status:** Draft — implementation pending

## 1. Product Summary

Tower Defense is a browser-based tower defense game with a React frontend and Python backend. When a game starts, the backend generates a random battlefield and the frontend displays an orthogonal route from a randomly selected screen edge to the player's base. Players will eventually place towers in build sites beside the route and defend against enemy waves.

The initial random-map implementation defines provisional map, route, and sprite dimensions; those values must be adjusted when final game sprites are selected.

## 2. Goals

- Deliver a complete, playable tower defense match.
- Provide clear player feedback for currency, health, waves, and errors.
- Keep the code modular enough to extend with more maps, enemies, towers, and waves.
- Support repeatable local testing and a straightforward run process.

## 3. Target Users

- Python developers learning game development.
- Casual players looking for a simple local strategy game.
- Reviewers or instructors evaluating a Python application.

## 4. MVP Features

### 4.1 Main Menu

The application should present at least a start action and an exit action.

### 4.2 Game Board

- Generate a randomized battlefield when a game starts and a new route for each subsequent wave; a new game also chooses a fresh map.
- Keep the headquarters fixed between waves and generate the new route clear of placed tower footprints.
- Begin each route at a randomly selected screen edge; allow straight routes and routes with turns.
- End the route at the player's base.
- Keep routes orthogonal and non-self-crossing. New-game routes have a minimum of 14 grid cells; routes between waves may be shorter when needed to avoid placed towers while preserving a valid path.
- Display build sites along either side of the route, outside the traversable path.
- Display a base image at the route endpoint.
- Keep path width and sprite clearance configurable; initial dimensions are provisional until sprites are defined.

### 4.3 Tower Placement

- Present all configured towers, costs, unlock waves, range, damage, and attack rate alongside available currency.
- Basic is unlocked at the start of a run; Rapid, Cannon, Splash, Detector, and Piercing unlock at waves 4, 9, 12, 18, and 23.
- Keep locked and unaffordable towers visible but disable purchase; derive availability from current wave and affordability from current currency.
- The player can select or cancel placement for any unlocked tower.
- Show an attack-range preview and valid/invalid placement feedback.
- Place towers only at unoccupied generated build sites, clear of the route, spawn, and base; clicking away from an available site gives concise placement feedback.
- Revalidate placement and funds on confirmation; deduct the cost exactly once only after a valid placement.

### 4.4 Combat

- The basic tower costs 50 currency, deals 20 damage per hit, attacks once per second, and has a three-map-unit range (240 pixels at the current 80-pixel cell size).
- Towers attack the furthest-along eligible enemy once per configured attack interval using elapsed game time. Attacks are deterministic instant hits; projectile visuals are not implemented.
- Damage goes through the shared enemy damage and reward lifecycle; towers stop firing while paused or after game over.

### 4.5 Enemies and Waves

- Present the enemy roster, health, speed, armor, base damage, and reward to the player.
- Enemies follow waypoints in a configured route.
- Waves contain groups of configured enemy types. Wave 1 starts with 8 Grunts; Grunts increase by one every two waves, and newly introduced specialist units start at three and increase by one every three waves. Swarm group sizes and boss counts remain type-specific.
- Enemies reaching the base reduce base health.
- A wave-ending state is shown before the next wave can begin.

### 4.6 Progression

- Currency is available for tower placement.
- Base health is shown at all times.
- The current wave or wave status is shown at all times.
- Optional tower upgrades may be included only after core behavior is stable.

### 4.7 Match Outcomes

- Victory occurs after all configured waves and remaining enemies are resolved.
- Defeat occurs when base health reaches zero.
- Victory and defeat screens include a restart or return option.

## 5. Functional Requirements

| ID | Requirement |
|---|---|
| FR-1 | The game shall start from a visible application entry point. |
| FR-2 | The game shall render a map and enemy route. |
| FR-3 | The player shall be able to place towers with the mouse or keyboard. |
| FR-4 | The game shall reject placement when the location is invalid or funds are insufficient. |
| FR-5 | Towers shall acquire and attack enemies in range. |
| FR-6 | Enemies shall move along route waypoints. |
| FR-7 | The game shall track and display base health, currency, and wave state. |
| FR-8 | The game shall spawn enemies according to a configurable wave definition. |
| FR-9 | Defeating enemies shall award configured currency. |
| FR-10 | The game shall end in victory or defeat under the stated rules. |
| FR-11 | The player shall be able to restart or exit after a match. |
| FR-12 | A new game shall generate a randomized map with an entry on a randomly selected screen edge and a route ending at the player's base. |
| FR-13 | The generated route shall not cross itself and shall provide build sites beside its path. |
| FR-14 | The route shall be wide enough for the configured enemy sprite; route and sprite dimensions shall be configurable and treated as provisional until art is selected. |
| FR-15 | The game interface and battlefield shall resize to use the full available browser viewport without page scrolling, fitting the complete projected map with minimal margin. |
| FR-16 | Enemy definitions, introduction waves, group counts, and spawn timing shall be data-driven and configurable. |
| FR-17 | Enemy movement, armour, shields, timed abilities, rewards, base attacks, and wave completion shall follow the documented lifecycle rules. |
| FR-18 | Enemy HP shall scale from its introduction wave using a configurable factor; summoned and split units shall not receive scaling twice. |
| FR-19 | Players shall place available towers only on valid, unoccupied map build sites and pay the configured cost exactly once. |
| FR-20 | Placed towers shall attack eligible in-range enemies on elapsed-time cooldowns and pause with the simulation. |

## 6. Non-Functional Requirements

- **Usability:** Essential actions should be discoverable and provide immediate feedback.
- **Reliability:** Invalid user actions must not corrupt game state.
- **Maintainability:** Game entities and configuration should be separated into clear classes or modules.
- **Performance:** The normal MVP match should support configured enemies and towers without noticeable stalling.
- **Compatibility:** The project should run in a standard Python environment on Windows.
- **Testability:** Core mechanics should be independently testable where practical.
- **Timing:** Movement and timed enemy abilities must use elapsed seconds and remain stable across frame rates.

## 7. User Interface Requirements

- The game shall use the full available browser viewport and resize the battlefield when the viewport changes.
- Render the battlefield in a single React Three Fiber canvas with a fixed elevated orthographic camera; retain the existing React shop and game controls.
- Treat all renderer positions as presentation-only; Python remains authoritative for game coordinates, placement, attacks, damage, and health.
- The layout shall adapt to desktop and smaller screen sizes without page scrolling.
- Visible mouse or keyboard interaction affordances.
- On-screen text for health, currency, wave, and game status.
- Clear visual differences between towers, enemies, path tiles, and valid build locations.
- Victory, defeat, pause, and restart states if pause/restart is implemented.

## 8. Acceptance Criteria

1. The application launches without an unhandled startup error.
2. A player can begin a match.
3. A valid tower placement deducts currency and creates an active tower.
4. An invalid placement does not create a tower or change currency incorrectly.
5. Enemies spawn, follow the route, and update their state.
6. Towers damage enemies and defeated enemies award currency.
7. Enemies stop at the base and deal configured damage only on attack ticks; base health never falls below zero.
8. The game enters victory after all waves are completed or defeat at zero health.
9. The README and setup instructions match the implementation.
10. Every configured enemy type has its expected base stats and introduction wave.
11. Damage, healing, regeneration, shields, timed effects, teleport pathing, and ghost detection follow the documented boundaries.
12. Defeats award currency once; base attackers, split children, and summoned enemies follow configured lifecycle and wave-completion rules.
13. HP is unscaled on introduction and scales once on later waves.

## 9. Enemy System

Enemy definitions and wave settings are in `backend/enemy_config.py`; runtime lifecycle and movement are in `backend/game_session.py`. The catalogue's HP, speed multiplier, armour, reward, ability parameters, and introduction wave are initial tuning targets.

| ID | HP | Speed multiplier | Armour | Reward | Ability |
|---|---:|---:|---:|---:|---|
| grunt | 100 | 1.0 | 0 | 10 | Standard |
| runner | 60 | 2.0 | 0 | 12 | Fast movement |
| tank | 400 | 0.5 | 10 | 25 | Armour |
| swarm | 30 | 1.5 | 0 | 5 | Groups of 8–15 |
| shield_bearer | 200 | 0.8 | 5 | 20 | 100-point shield |
| regenerator | 250 | 0.9 | 0 | 25 | Regenerate 5 HP/s |
| splitter | 180 | 1.0 | 0 | 20 | Spawn 3 swarm units on defeat |
| ghost | 120 | 1.3 | 0 | 20 | Requires tower detection |
| healer | 150 | 0.8 | 0 | 30 | Heal nearby allies 10 HP/s |
| armoured_tank | 800 | 0.4 | 25 | 50 | Heavy armour |
| teleporter | 160 | 1.1 | 0 | 35 | Jump 160 path pixels every 8 seconds |
| boss | 3000 | 0.5 | 15 | 200 | Summon 5 grunts every 10 seconds |

### Combat and lifecycle rules

- Movement uses 50 normal pixels/second multiplied by the enemy speed; speed remains constant as HP scales.
- Incoming damage of zero or less does no damage. Positive non-piercing damage becomes `max(1, incoming - armour)`. Armour is applied before shield absorption, so it reduces shield damage first and applies normally after the shield breaks. Explicit armour-piercing damage bypasses armour.
- Shields absorb damage before HP. Shield state and health are returned for visual feedback.
- Healing and regeneration use elapsed seconds and cannot raise HP above maximum.
- Splitter children spawn at the parent's route progress, count toward wave completion, do not award currency, and cannot split recursively. Boss-summoned grunts also count toward completion and do not award currency.
- Enemy defeat and rewards resolve once. Enemies that reach the base remain alive and targetable while attacking at their configured interval; they do not grant rewards merely for reaching it. Base health is clamped at zero and defeat triggers once.
- Ghosts continue moving and attack the base normally, but the UI hides them and the targeting helper rejects them unless the caller supplies `canDetectGhost`.
- Teleporting advances along the route's cumulative distance, so turns are followed and the endpoint is clamped.
- Wave HP scaling is `round(baseHP * factor ** (wave - introductionWave))`, with configurable factor 1.12. Scaling occurs only for wave-spawned enemies; summons and split children use base HP.
- Enemy introductions follow the requested schedule from Grunt at wave 1 through Boss at wave 30. Earlier types remain mixed into later waves. Counts and spawn intervals are configuration values, not final balance.

### Tower and rendering scope

The live tower catalogue defines Basic, Rapid, Cannon, Splash, Detector, and Piercing with their unlock waves in `backend/tower_config.py`. Before the first wave starts, the session reports wave-one shop eligibility; thereafter the authoritative session wave controls unlocks. There is no save/load system. Placement validates unlock, currency, generated build sites, route/base clearance, and occupancy on the server before charging. Towers use elapsed-time cooldowns and shared enemy damage/reward handling. Splash hits each eligible target in its blast radius; Detector can target ghosts; Piercing bypasses armour. A fresh orthogonal path is generated for every subsequent wave while preserving the headquarters location and clearing placed tower footprints. The procedural Three.js renderer uses distinct weapon silhouettes for each tower and a separate silhouette for every enemy type; it uses no letter labels as unit graphics. Tower-hit events are sent in the status response for visual projectiles; renderer transforms never drive authoritative gameplay. No third-party GLB/glTF model or licensed texture pack is currently included. Ranges and scene scale remain provisional.

## 10. Future Enhancements

- Tower upgrades and selling.
- Several maps and difficulty levels.
- Special enemy abilities.
- Sound effects and music.
- Persistent settings and high scores.
- Automated tests and continuous integration.
