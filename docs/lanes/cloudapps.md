# The app switch: not finished, not in

A switch, off by default, that would let a cloud service see what an app holds when a question names
the app. `cloudapps.patch` is the work so far, for `git am` on top of commit 3c227526. It was checked
with stand-in companies only. A second reader found it **not solid**:

1. The yes is bound to the company's name, not its address: another `OPENAI_BASE_URL` keeps it on.
2. A file written by hand can turn it on: the key that seals the yes lies in the same file.
3. After switching off, later answers that repeat an app's words still go with the next questions.
4. Ordinary sentences send an app ("how can I be more consistent in my habits").
5. After a retry, "Sent to ..." can be missing although the words were sent.

Also: words an app saved itself go, even if it made a reminder from them; "don't use my Water app"
still sends it.
