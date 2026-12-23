# The app switch: not in until two reading teams say it holds

A switch, off by default, that lets a cloud service see what one app holds when a question names it with
the word "app" ("my Water app"). `cloudapps.patch` is one commit for `git am` on top of claude/lane-joined
edc8f6fc. Checked with stand-ins only; no full run since its last rule; no second reader since the repairs.

Still sends: a refusal worded as a question ("can you keep my Water app to yourself?"), and "what is the water
app I should get" when an app is called Water. The "Sent to" line shows it. Copying the whole data folder, or
editing CanUEven's own files, keeps or turns the switch on; docs/security.md says so.
