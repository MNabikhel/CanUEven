# How Chinese characters are written

`strokes.txt` holds, for about 9,000 characters, the pronunciation and the middle line of each
stroke in the order in which it is written. CanUEven reads it for "How do you write thank you in
Chinese?". The first lines of the file say where it comes from and what was changed.

The strokes are under the Arphic Public License (`ARPHICPL.TXT`), not under the terms of the rest
of CanUEven: keep that file next to it. `make.mjs` makes the file again; CanUEven does not run it.
