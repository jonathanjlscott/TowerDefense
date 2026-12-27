# Tower Defense Development Instructions

## Purpose

Use these instructions when implementing or modifying the Tower Defense application.

## Repository Layout

- `frontend/` — React user interface and React Three Fiber battlefield renderer (`src/GameScene.jsx`).
- `backend/main.py` — Python API entry point.
- `backend/enemy_config.py` — enemy catalogue and wave tuning values.
- `backend/game_session.py` — tower placement, movement, wave, damage, ability, and lifecycle logic.
- `backend/tower_config.py` — data-driven tower catalogue and map-unit range conversion.
- `backend/TowerDefense.pyproj` — Visual Studio Python project configuration.
- `backend/requirements.txt` — Python API dependencies.
- `TowerDefense.slnx` — Visual Studio solution.
- `README.md` — setup and usage guide.
- `docs/PRD.md` — product requirements.
- `docs/BRD.md` — business requirements.
- `docs/Instruction.md` — repository implementation instructions.
- `tests/` — automated tests.
- `assets/` — optional images, audio, fonts, and other runtime assets.

## Development Rules

1. Read the PRD and BRD before changing gameplay behavior.
2. Implement the smallest complete feature that satisfies the requirement.
3. Keep gameplay state separate from rendering when practical.
4. Use named constants or configuration structures for costs, damage, health, speed, and wave values.
5. Do not introduce a game engine dependency unless the README and project configuration are updated as part of the change.
6. Prefer data classes or regular classes with clear responsibilities over a single large script.
7. Preserve the Windows and Visual Studio workflow when adding files.
8. Add or update tests for core mechanics when the repository gains a test project.

## Implementation Order

### 1. API and frontend contracts

- Define each gameplay operation in Python before connecting React controls.
- Keep the Python API authoritative for currency, health, placement, and combat state.
- Keep React responsible for presentation and user input; Three.js transforms and animations must not alter gameplay.
- Map backend pixel coordinates to the centered ground plane using `GAME_TO_WORLD_SCALE`; inverse-map raycast hits before calling the existing placement API.
- Consume backend shot events for firing effects; do not infer hits from renderer animation.
- Use `/api` relative URLs in the frontend.

### 2. Application shell

- Add the game entry point.
- Initialize the window and game loop.
- Implement clean startup and shutdown behavior.

### 2. Core game state

Create separate state for:

- Match status.
- Base health.
- Currency.
- Current wave.
- Towers.
- Enemies.
- Projectiles, if implemented.

### 3. Map and enemy route

- Generate a randomized route at game start and for each new wave; keep the base fixed between waves and keep the route clear of placed towers.
- Begin each route at a random screen edge and end at the base.
- Keep generated routes orthogonal and non-self-crossing.
- Keep route width, cell size, and sprite clearance configurable until final game art is selected.
- Render build sites on both sides of the route without placing them on the traversable path.
- Render the base image at the route endpoint.
- Validate that placement coordinates are outside invalid areas.

### 4. Towers and combat

- Implement placement against generated build sites and revalidate cost, occupancy, route, spawn, and base clearance on confirmation.
- Track targets and attack cooldowns in elapsed game time.
- Use `GameSession.can_target` for detection requirements.
- Use `GameSession.apply_damage` and `GameSession.apply_slow` from tower attacks.
- Award configured enemy rewards through the enemy lifecycle; do not duplicate rewards in tower code.
- Add tower types incrementally; the current live implementation starts with the basic tower.

### 5. Waves and progression

- Define wave data in one configuration structure.
- Spawn enemies on schedule.
- Advance through waves.
- Detect victory and defeat.

### 6. Interface and feedback

- Render health, currency, wave, and status information.
- Show clear success and failure states.
- Prevent invalid actions from silently changing state.

## Coding Standards

- Use descriptive names; avoid unexplained one-letter variables outside short loop indices.
- Keep methods small and focused.
- Validate external input and configuration values.
- Avoid hard-coded gameplay values scattered throughout the code.
- Use consistent spacing and Python naming conventions.
- Handle missing assets or configuration as startup errors with clear messages rather than silent fallbacks.

## Input and Timing

- Accept mouse or keyboard input in the event loop.
- Use elapsed time for movement and cooldowns rather than assuming a fixed frame rate.
- Clamp elapsed time if a large pause or suspended process could otherwise cause excessive movement.

## Verification Checklist

Before completion:

- Start the backend with `python -m uvicorn backend.main:app --reload --port 8000` from the repository root.
- Start the frontend with `npm.cmd --prefix frontend run dev`.
- Run backend tests with `python -m unittest discover -s tests -v`.
- Enemy movement, timed abilities, interval-based base attacks, pause behavior, wave completion, and victory/defeat transitions are covered.
- Defeated enemies grant exactly the configured reward once; base attackers and split/summoned children follow the documented lifecycle and completion rules.
- Ghost targeting requires an explicit detection capability.
- The README setup steps are accurate.
- No placeholder assets or dependencies remain unexplained.

## Change Boundaries

Do not add unrelated features, such as multiplayer, monetization, accounts, or persistent cloud services, while completing the MVP. Record enhancements in the PRD for a later version.
