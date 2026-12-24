# Release draft: a proposal for the owner

Nothing here is released. CHANGELOG.md and the version number are unchanged. Whether to release, and
under which number, is the owner's to decide. Part 1 is the proposed CHANGELOG entry. Part 2 is what
to weigh before saying yes.

## 1. Proposed entry for CHANGELOG.md

    ## 0.6.0 (beta)

    Nobody has used this version on real glasses yet.

    - **Make your own app by talking.** Tell the glasses what you want, then say what to change.
      The AI builds it; a small model on your computer often fails at this.
    - **Apps come ready.** 28 of them, shown on the screen **Apps**. **Home By** says when you can
      really go home, from your meetings and what is left to do.
    - **An assistant for everyday things.** Timers, lists and reminders by saying so, several in
      one sentence; "undo" takes a timer or list change back. With your calendar connected, ask
      what is next or when you could meet. It does not always understand. The assistant may use
      your apps and lists unless you switch that off.
    - **My things.** Notes, reminders for another day, flash cards, talks, names and papers, kept
      on your computer. Nothing is kept until you ask for it.
    - **Connectors.** Connect a calendar or another service if you choose to. None is switched on
      for you.
    - **A chat line on the computer.** Type what you want done, or ask where something is, without
      the glasses. Some of it works with no AI chosen.
    - **Before ChatGPT or Claude**, the computer's screen says that nothing is private there. When
      you switch from LM Studio there, it also offers to delete personal information first.
    - **Ask ChatGPT or Claude about one of your apps**, only after you switch this on. Each time
      it asks before anything from the app is sent.
    - **A fault of 0.5.0 is repaired:** after a download that was cut off, CanUEven could say it
      was ready to hear you and then write wrong words.
    - **Updating is sturdier:** an update fetches fewer files to check itself, and a dropped
      connection is tried again. (This helps from the update after this one.)
    - **With a proxy** set by its address, updates, the speech model and a cloud service now go
      through it. Automatic proxy scripts and SOCKS proxies are not used.
    - Your settings, keys, the phone's code, the speech model and the pages the AI built stay as
      they were. No connector and no cloud service is switched on by itself.

## 2. What changes about privacy, and what nobody has tried

**Privacy** (the full text is [security.md](../security.md)):

- With LM Studio, questions and answers stay on your computer and CanUEven does not save or log
  them. LM Studio keeps its own logs.
- With ChatGPT, Claude or another service on the internet, assume nothing you say or type is
  private. A few sentences that open like "remember that ..." are not sent without a tap; this is
  a short list, not a filter.
- With such a service, "yes" to shaping an app by talking covers what you say about that app: a
  private sentence that sounds like a change may then be sent without asking again.
- A speech server of your own (`STT_URL`) receives all sound, other people's words included. A
  speech program of your own (`STT_CMD`) does not get other people's words.
- What you keep under My things, what the new apps save and your connections are new on your
  computer's disk. security.md lists each file and where to delete it.
- Plain Wi-Fi between phone and computer is not encrypted, as before.

**Nobody has tried:** real G2 glasses or the Even app on a real phone; a real ChatGPT or Claude
key, so real cost and waiting time are unknown; a real Microsoft sign-in for Work IQ; a real
calendar or other account; a Mac or Windows PC by hand; LM Studio's own window with this version; a
real company network; a deliberate attack on the box that apps run in; the Chinese words by a
native reader. The checks use stand-ins, and the voice in the simulator was mostly a computer
voice.

**Known faults** ([the list](faults/open-tonight.md)), the worst first. They were found with
stand-ins:

- "Stop it." said to somebody else closes the open app.
- Some "undo" and "that is not what I said" answers say nothing changed while the wrong item stays.
- Several everyday sentences, mostly about moving or cancelling a reminder, are not understood.
- With the one small real model that was measured (morning of 23 December), 69 of 189 freely worded
  instructions came out right and 49 came out wrong; the rest were mostly not done, and it said so. In
  12 of 200 sentences something was changed wrongly or only in half. Nothing was sent without a tap. A
  larger model, ChatGPT and Claude were not measured.
