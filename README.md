# Tower Defense

A full-stack tower defense application with a React frontend and Python backend.

## Repository Structure

```text
TowerDefense/
  frontend/       React application (Vite)
  backend/        Python API (FastAPI)
  docs/           Product, business, and development documentation
  tests/          Automated tests
  assets/         Shared media and source assets
  README.md
  TowerDefense.slnx
```

## Requirements

- Windows
- Python 3.10 or newer
- Node.js 20 or newer
- npm
- Visual Studio 2026 with Python and JavaScript tooling (optional)

## Install

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r backend\requirements.txt
cd frontend
npm.cmd install
cd ..
```

## Run

Start the Python API:

```powershell
.\.venv\Scripts\Activate.ps1
python -m uvicorn backend.main:app --reload --port 8000
```

Start the React frontend in a second terminal:

```powershell
cd frontend
npm.cmd run dev
```

Open the Vite URL printed by npm, normally `http://localhost:5173`.

API health endpoint:

```text
http://localhost:8000/api/health
```

## Architecture

- React owns presentation and browser interaction, using the full available browser viewport. React Three Fiber/Three.js render the battlefield; React continues to own the shop and controls.
- Python owns authoritative game rules, positions, wave progression, currency, placement validation, targeting, damage, health, and API endpoints.
- The Python API generates a randomized orthogonal route for each new game and each subsequent wave, returning adjacent build sites. Between waves the headquarters stays at the same location, and route generation avoids placed tower footprints; on crowded maps, route length can shorten to preserve a valid passage.
- The Python enemy system supports configured waves, movement, shields, armour, timed abilities, rewards, and interval-based base attacks.
- The renderer maps backend pixel coordinates to a centered Three.js ground plane at 0.025 world units per pixel; ground-plane pointer hits are converted back to backend pixels and use the existing placement endpoint.
- Current 3D art is procedural low-poly geometry: terrain, route, fortified HQ, six distinct weapon silhouettes, and enemy silhouettes keyed to each configured enemy type. Ghost silhouettes appear when a detector is deployed. Actual tower-hit events in Python status drive visual tracer projectiles; no letters are used as unit or weapon graphics.
- Each frontend app launch requests a fresh game and randomized map from the existing `/api/game/new` endpoint; React Strict Mode is guarded against duplicate initialization requests.
- Browser audio is an optional presentation layer synthesized with the Web Audio API from existing status transitions and confirmed shot IDs; it does not alter Python gameplay. Press **Enable sound** (or **Test sound**) after launch to authorize and verify audio; mute and effects volume persist in local storage. Music is not implemented, and no sample audio files or third-party audio licences are included.
- The tower shop displays Basic, Rapid, Cannon, Splash, Detector, and Piercing towers with wave unlocks; Basic is available at run start and later towers unlock at waves 4, 9, 12, 18, and 23.
- Players can purchase unlocked towers at open map build sites; attacks target eligible enemies through shared armour, shield, ghost-detection, splash, and reward handling.
- No GLB/glTF models, textures, animation clips, or third-party asset licence records are supplied. The existing SVG fort (`frontend/public/assets/base.svg`) remains in the repository but the 3D scene uses a procedural HQ. The existing `hero.png` has no verified provenance and is not used. Procedural geometry is prototype art, not a delivered model pack.
- Initial map dimensions and scene scale are provisional; tune route width and sprite clearance after final art is selected.
- The frontend uses `/api` relative URLs.
- Vite proxies `/api` to `http://localhost:8000` during development.

## Documentation

- [Product Requirements Document](docs/PRD.md)
- [Business Requirements Document](docs/BRD.md)
- [Development Instructions](docs/Instruction.md)

## Testing

Run the backend tests from the repository root:

```powershell
python -m pytest -q
```

Run frontend lint, unit tests, and a production build from `frontend`:

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

The frontend Node tests cover game-coordinate conversion and deduplication/selection of snapshot-driven audio events. Browser audio playback still needs manual verification in a Web Audio-capable browser.
