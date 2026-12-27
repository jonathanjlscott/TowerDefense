from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.enemy_config import HP_SCALE_PER_WAVE, MAX_WAVE, NORMAL_SPEED_PX_PER_SECOND, enemy_catalogue
from backend.game_config import GAME_CONFIG
from backend.game_session import GameSession


game = GameSession()


class TickRequest(BaseModel):
    elapsedSeconds: float = Field(ge=0, le=5)


class PauseRequest(BaseModel):
    paused: bool


class TowerPlacementRequest(BaseModel):
    towerId: str
    x: float = Field(allow_inf_nan=False)
    y: float = Field(allow_inf_nan=False)


app = FastAPI(title="Tower Defense API", version="1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "tower-defense-api"}


@app.get("/api/game/status")
def game_status() -> dict[str, Any]:
    return game.status()


@app.get("/api/game/config")
def game_config() -> dict[str, Any]:
    config = {**GAME_CONFIG}
    config["enemies"] = enemy_catalogue()
    config["towers"] = game.tower_catalogue()
    config["maxWave"] = MAX_WAVE
    config["hpScalePerWave"] = HP_SCALE_PER_WAVE
    config["normalSpeed"] = NORMAL_SPEED_PX_PER_SECOND
    return config


@app.get("/api/game/map")
def game_map() -> dict[str, Any]:
    return game.game_map


@app.post("/api/game/new")
def new_game() -> dict[str, Any]:
    game.new_game()
    return {"status": game.status(), "map": game.game_map}


@app.post("/api/game/waves/start")
def start_wave() -> dict[str, Any]:
    try:
        game.start_wave()
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    return {**game.status(), "map": game.game_map}


@app.post("/api/game/tick")
def tick_game(request: TickRequest) -> dict[str, Any]:
    game.tick(request.elapsedSeconds)
    return game.status()


@app.post("/api/game/pause")
def pause_game(request: PauseRequest) -> dict[str, Any]:
    try:
        game.set_paused(request.paused)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    return game.status()


@app.post("/api/game/towers/place")
def place_tower(request: TowerPlacementRequest) -> dict[str, Any]:
    try:
        game.place_tower(request.towerId, request.x, request.y)
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    return game.status()
