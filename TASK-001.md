\# TASK-001.md



\# Project LianXing AI OS



\## Task Information



\*\*Task ID:\*\* TASK-001



\*\*Story:\*\* STORY-001



\*\*Epic:\*\* EPIC-001



\*\*Title:\*\* Initialize Tauri 2 + React + TypeScript Project



\*\*Priority:\*\* Critical



\*\*Estimated Scope:\*\* Small



\*\*Status:\*\*

\- \[ ] Planned

\- \[ ] In Progress

\- \[ ] Review

\- \[ ] Done



\---



\# Objective



Create the initial runnable desktop project for LianXing AI OS using:



\- Tauri 2

\- React

\- TypeScript

\- Vite

\- npm



This task only creates the base application.



Do not implement any business feature.



\---



\# Current Task Only



Complete only the following:



1\. Initialize a new Tauri 2 project.

2\. Use React and TypeScript.

3\. Use Vite.

4\. Confirm the frontend starts.

5\. Confirm the Tauri desktop window starts.

6\. Replace the default screen with a minimal LianXing home screen.

7\. Add a basic README with run commands.



Stop immediately after completing this task.



\---



\# Required Home Screen



The application must display:



```text

LianXing AI OS

Version 0.1

Desktop foundation initialized

```



No sidebar.



No chat interface.



No project panel.



No avatar.



No AI provider.



\---



\# Allowed Changes



Codex may create or modify only files required for project initialization, including:



\- package.json

\- package-lock.json

\- vite.config files

\- tsconfig files

\- src/

\- src-tauri/

\- public/

\- index.html

\- README.md

\- .gitignore



Do not create future feature modules.



\---



\# Explicitly Excluded



Do not implement:



\- DeepSeek

\- OpenAI

\- Ollama

\- Codex integration

\- Provider abstraction

\- SQLite

\- Local memory

\- Voice recognition

\- Text-to-speech

\- Project scanning

\- Git project analysis

\- Task approval system

\- Live2D

\- Video generation

\- Authentication

\- Cloud sync

\- React Router

\- State management libraries

\- UI component libraries



Do not install dependencies unrelated to basic Tauri startup.



\---



\# Implementation Requirements



\## Frontend



Use:



\- React

\- TypeScript

\- Vite



Keep `App.tsx` minimal.



Do not create unnecessary components.



\## Desktop



Use Tauri 2.



Use the default secure Tauri permissions unless initialization requires a minor adjustment.



Do not add plugins.



\## Styling



Use simple CSS only.



Do not install Tailwind CSS.



Do not add animations.



Do not use remote fonts or assets.



\---



\# Validation Commands



Run the appropriate commands for the generated project.



At minimum:



```bash

npm install

npm run build

npm run tauri dev

```



If `npm run tauri dev` cannot remain open during validation, confirm that:



1\. The Rust build completes.

2\. The Tauri window launches successfully.

3\. The home screen renders.

4\. The process is then stopped cleanly.



Also run:



```bash

cargo check

```



from the correct Rust project directory when applicable.



\---



\# Acceptance Criteria



This task passes only when all conditions are true:



\- \[ ] Tauri 2 project exists

\- \[ ] React is configured

\- \[ ] TypeScript is configured

\- \[ ] Vite is configured

\- \[ ] npm dependencies install successfully

\- \[ ] Frontend build succeeds

\- \[ ] Rust check succeeds

\- \[ ] Tauri desktop window launches

\- \[ ] Required home text is visible

\- \[ ] README contains installation and run instructions

\- \[ ] No unrelated functionality exists

\- \[ ] No secrets or API keys exist

\- \[ ] No large models or binary assets were downloaded



\---



\# Failure Handling



If Node.js, Rust, Cargo, or a Tauri system dependency is missing:



1\. Do not redesign the project.

2\. Do not switch frameworks.

3\. Complete all files that can safely be created.

4\. Report the exact missing prerequisite.

5\. Provide the exact installation or repair command.

6\. Mark the task as `BLOCKED`.

7\. Stop.



If project initialization partially fails:



1\. Inspect the actual error.

2\. Fix only the initialization issue.

3\. Retry validation.

4\. Do not add workarounds unrelated to this task.



\---



\# Review Requirements



After implementation, review against `REVIEW.md`.



Pay particular attention to:



\- Scope control

\- Build success

\- Unnecessary dependencies

\- Unrelated generated files

\- README accuracy

\- Secure default configuration



\---



\# Required Final Response



Use exactly this structure:



\## Task Summary



Briefly describe what was created.



\## Files Modified



List created and modified files.



\## Validation



List every command run and its result.



\## Review Result



Use one value only:



\- PASS

\- REQUIRES CHANGES

\- BLOCKED



\## Remaining Work



State that future features remain outside this task.



Stop after the report.



Do not begin TASK-002.

