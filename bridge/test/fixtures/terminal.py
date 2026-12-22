# Runs a program in a terminal of its own, for the checks of the start window: what comes in here is typed
# there, what it prints comes out here. When the input ends, the terminal is closed, like a window.
import os, pty, select, sys

pid, fd = pty.fork()
if pid == 0:
    os.execvp(sys.argv[1], sys.argv[1:])
while True:
    ready = select.select([0, fd], [], [])[0]
    try:
        if fd in ready:
            out = os.read(fd, 65536)
            if not out:
                break
            os.write(1, out)
        if 0 in ready:
            typed = os.read(0, 1024)
            if not typed:
                break
            os.write(fd, typed)
    except OSError:
        break
os.close(fd)
