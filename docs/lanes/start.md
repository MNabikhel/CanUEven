# How a lane goes on in a new chat

1. You work on claude/lane-<yours>, which exists: git fetch it and go on from its head. Push only there. No force push, no pull request, no other branch, no version change, no CHANGELOG, no real keys or accounts. The development branch is claude/peaceful-gates-7kx47g; the main chat puts things there.
2. Read: CLAUDE.md; your handover in docs/lanes on your branch; then from the development branch (git show origin/claude/peaceful-gates-7kx47g:<file>): docs/lanes/tasks/<yours>.md (the whole task), docs/lanes/board.md (who owns which files, what is settled, what the owner decided), docs/lanes/faults/privacy.md. Where they differ, the board wins over the task.
3. Merge the development branch into yours, then cd bridge && npm ci, node test/make-traditional.mjs. On a conflict in a sentence people read, the shorter new one stays. README.md and docs/security.md belong to the main chat: keep its text and put your words into your report.
4. The owner wants speed: work with a team of up to 8 helpers at a time wherever the work splits into separate parts (faults in different files, building, trying as a wearer, reviewing), and do small things yourself. Nobody waits: when one part is stuck, the next one begins. Read parts of files, not whole ones. Run the checks of the files you touch; the full npm test once before you call it finished, and again only after a repair.
5. Small commits, pushed as you go: a chat can end at any time, and the next one goes on from what is pushed.
6. Whatever people say, keep or connect: check it with test/fixtures/watch.mjs (claude/lane-promises, taken unchanged).
7. FINISHED means: the full npm test is green on your head with the newest development branch merged; somebody who built none of it has reviewed it and tried it as a wearer; docs/lanes/<yours>.md says what a person can do now, what is left, what was not tried, and the words for README.md and docs/security.md. Then send the main chat (session_01QPFq2F6pfirJj1nf1xdSdc) the commit in a few lines and end your turn. No messages about steps on the way, except for a fault that hurts others or a decision you need.
8. While you wait for something, end your turn: messages wake you.

# The time (the owner, 2026-12-22 at 22:20 UTC: ten more hours, everything ends at 08:20 UTC on 2026-12-23)

- 02:00 UTC: last moment to hand a finished piece to lane-joined. Hand over earlier when it is finished: the sooner it is joined, the longer it is tested. What is not finished by then stays on its branch, with a handover, and does not go in.
- 02:00 to 07:15 UTC: everybody tests the joined version end to end (set-up, first day, whole working days, every button, things going wrong, privacy, what can be taken away) and repairs, round after round, until two rounds in a row find nothing.
- 07:15 UTC: only repairs of faults that hurt. 08:20 UTC: the end.
- The added time is for finishing, reviewing and testing, not for many new areas. New ones come from the main chat only.
