# TASK-041 — AI Character Factory

## Objective
Create portable character packages from prompts and optional reference images.

## Modes
Prompt only; Single Reference (recommended); Multi Reference for face, hair, outfit, pose, accessory and style.

## Capabilities
Style/preservation instructions, transparent full body, expressions, eyes, mouth closed/A/I/U/E/O, metadata, renderer-ready structure, validation, preview, import/export.

## Rules
Image providers are replaceable; no GPT Image hardcode; packages contain no AI Core logic; one image is enough for normal use; multi-reference is advanced; assets are reviewed before packaging.

## Acceptance
Text-only and one-reference creation work; preservation rules work; validator catches invalid manifests/missing assets; package installs without code changes; character switching is settings-only; references obey retention; runtime contract compatibility passes.

## Deliverables
Wizard, prompt builder, provider interface, manifest, validator, package builder, preview, tests and docs/Character-Platform.md.
