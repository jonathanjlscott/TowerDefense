# Business Requirements Document (BRD)

## Document Information

- **Project:** Tower Defense
- **Version:** 1.0
- **Status:** Draft — implementation pending

## 1. Business Objective

Create an approachable tower defense game that provides a short, complete gameplay loop: enemies follow a path, towers attack those enemies, and the player earns currency to add or upgrade defenses. The game will demonstrate core Python game-development concepts and provide a usable local application for learning and entertainment.

## 2. Business Scope

### In Scope

- A playable browser game with a React frontend and Python backend.
- Randomly generated maps with routes entering from a selected screen edge and ending at the player's base.
- Player-controlled tower placement and automatic basic-tower combat.
- Enemy waves and progression.
- Win and lose conditions.
- Local, session-based scoring and resources.

### Out of Scope for the Initial Release

- Online accounts or multiplayer.
- Cloud saves and leaderboards.
- In-app purchases or advertising.
- A commercial art or audio package.
- Mobile or web deployment.

## 3. Stakeholders

| Stakeholder | Interest |
|---|---|
| Player | Easy controls, readable feedback, and an enjoyable challenge |
| Developer | A maintainable Python codebase and clear implementation requirements |
| Reviewer | Evidence that the game meets functional and quality criteria |

## 4. Business Rules

1. Each generated route starts at a randomly selected screen edge and ends at the player's base.
2. Generated routes may be straight or include turns, but must not cross themselves.
3. The route must be wide enough for the configured enemy sprite; final dimensions depend on selected game art.
4. Build sites must be available on either side of the route and outside the traversable path.
5. Each enemy reaching the base reduces the player's base health.
6. Towers may only be placed in valid build locations and placement costs available in-game currency.
7. Enemy rewards are granted only after an enemy is defeated.
8. The player wins after all planned waves have been completed and no enemies remain.
9. The player loses when base health reaches zero.
10. Game progress is session-local unless a save feature is added in a later release.

## 5. Success Measures

- A first-time player can start a game and understand the controls without external instructions.
- A complete wave can be started, completed, and followed by another wave or victory state.
- Invalid tower placement is prevented and clearly communicated.
- The game can be restarted after victory or defeat.
- The application runs consistently on a supported Windows development environment.

## 6. Constraints and Assumptions

- The MVP will use simple shapes or lightweight assets and is not expected to have production-quality artwork.
- Game configuration may be stored in code or local data files.
- The implementation will run locally and require no external service.
- Frame rate and gameplay timing may vary across devices; use frame-independent timing where practical.

## 7. Risks

| Risk | Mitigation |
|---|---|
| Scope grows beyond the MVP | Prioritize the PRD requirements and defer enhancements |
| Difficulty balance is inconsistent | Add configuration constants and perform manual playtesting |
| Controls are unclear | Add visible labels, instructions, and contextual feedback |
| Performance declines with many entities | Use simple data structures and bounded entity lists |

## 8. Approval Criteria

The initial release is approved when the MVP requirements in the PRD are implemented, the game supports a complete play session, and the documented setup and run instructions are verified.
