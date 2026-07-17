# TASK-042 — Desktop Character Runtime

## Objective
Implement renderer-independent desktop runtime, motion, emotion, behavior and desktop controls.

## Controls
Transparent window, drag, free/preset/smart scale, DPI and multi-monitor placement, dock, click-through, always-on-top, opacity, shortcut, saved placement, reduced-motion and disabled-character modes.

## States
hidden, appearing, idle, listening, thinking, speaking, interrupted, acting, sleeping, error.

## Motions
Blink, breathe, gaze, nod, talk; walk, run, jump, crawl out, enter, exit; sit, lie, sleep, wake, stretch, read, drink, write, carry; smile, laugh, cry, angry, surprised, embarrassed, proud, worried, celebrate.

## Behavior flow
application event -> behavior rule -> emotion -> motion sequence -> speech cue -> renderer adapter.

## Acceptance
Multi-monitor move/scale and restore work; click-through is recoverable; lip sync and interruption work; semantic motion IDs resolve with safe fallback; runtime crash does not break chat; character can be disabled; renderer is replaceable.

## Deliverables
State machine, window controls, adapter, initial renderer, motion resolver, emotion/behavior engines, event bus, persistence, tests and runtime/animation docs.
