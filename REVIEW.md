\# REVIEW.md



\# Project LianXing AI OS



Version 1.0



\---



\# Purpose



This document defines the mandatory review process for every completed task.



No task is considered complete until this review has been performed.



\---



\# Review Order



Always review in this order:



1\. Scope

2\. Functionality

3\. Build

4\. Architecture

5\. Code Quality

6\. Security

7\. Documentation

8\. Git Readiness



If any review fails,



the task is NOT complete.



\---



\# 1. Scope Review



Verify that only the requested task was implemented.



Checklist



\- \[ ] Only requested functionality added

\- \[ ] No unrelated features

\- \[ ] No hidden functionality

\- \[ ] No future work implemented

\- \[ ] No unnecessary refactoring



Pass Criteria



The implementation exactly matches the task.



\---



\# 2. Functionality Review



Verify that the feature works.



Checklist



\- \[ ] Feature behaves correctly

\- \[ ] UI works

\- \[ ] No runtime error

\- \[ ] Inputs validated

\- \[ ] Expected output produced



Pass Criteria



Feature works as requested.



\---



\# 3. Build Review



Run



npm install



npm run dev



npm run build



Rust check if applicable.



Checklist



\- \[ ] Build successful

\- \[ ] No TypeScript errors

\- \[ ] No Rust errors

\- \[ ] No missing dependency

\- \[ ] No broken imports



Pass Criteria



Project builds successfully.



\---



\# 4. Architecture Review



Verify architecture.



Checklist



\- \[ ] Follows Architecture.md

\- \[ ] Correct folder placement

\- \[ ] Correct module ownership

\- \[ ] Provider abstraction respected

\- \[ ] No circular dependency

\- \[ ] Low coupling

\- \[ ] High cohesion



Pass Criteria



Architecture remains clean.



\---



\# 5. Code Quality Review



Checklist



\- \[ ] Small functions

\- \[ ] Single responsibility

\- \[ ] Meaningful names

\- \[ ] No duplicated code

\- \[ ] No dead code

\- \[ ] No commented-out code

\- \[ ] No magic numbers

\- \[ ] No unnecessary console.log



Pass Criteria



Code is maintainable.



\---



\# 6. Security Review



Checklist



\- \[ ] No API Key committed

\- \[ ] No hardcoded password

\- \[ ] No unsafe shell command

\- \[ ] No dangerous delete

\- \[ ] No unrestricted file access

\- \[ ] Environment variables used

\- \[ ] Sensitive data masked



Pass Criteria



No security issue introduced.



\---



\# 7. Documentation Review



Checklist



\- \[ ] README updated if needed

\- \[ ] Architecture updated if affected

\- \[ ] PRD updated if behavior changed

\- \[ ] Roadmap updated if milestone completed



Pass Criteria



Documentation reflects implementation.



\---



\# 8. Git Readiness



Checklist



\- \[ ] Only related files changed

\- \[ ] No temporary files

\- \[ ] No debug files

\- \[ ] No cache files

\- \[ ] No generated secrets

\- \[ ] Commit scope is small

\- \[ ] Commit message is clear



Suggested Commit Format



feat(chat): create message panel



fix(provider): correct timeout



refactor(ui): simplify sidebar layout



docs(architecture): update provider design



Pass Criteria



Repository is ready to commit.



\---



\# Review Result



One of the following statuses must be returned.



PASS



The task is complete.



READY FOR NEXT TASK



The repository is stable.



REQUIRES CHANGES



List all required fixes.



BLOCKED



Describe blocking issue.



\---



\# Required Output Format



Every completed task must end with



\## Task Summary



\## Files Modified



\## Validation



\## Review Result



PASS / REQUIRES CHANGES / BLOCKED



\## Remaining Work



Stop.



\---



\# Review Principles



Never approve code because it compiles.



Never approve code because it looks correct.



Always verify.



Always build.



Always review.



Always stop after review.



\---



\# Definition of Complete



A task is complete only when



\- Scope review passes

\- Functionality review passes

\- Build review passes

\- Architecture review passes

\- Code quality review passes

\- Security review passes

\- Documentation review passes

\- Git readiness passes



If any review fails,



the task returns to implementation.



Never continue to the next task until the current review passes.



\---



\# End of Review Document

