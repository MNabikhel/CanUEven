"""Feeds a virtual microphone for the simulator test.

Usage: feeder.py <fifo> <queue-file>
Writes silence into the fifo in real time. When <queue-file> appears (raw 16 kHz
16-bit mono PCM), plays it into the fifo once and deletes it."""
import os, sys, time

fifo, queue = sys.argv[1], sys.argv[2]
fd = os.open(fifo, os.O_WRONLY)
frame = 3200  # 100 ms at 16 kHz s16le mono
while True:
    data = b""
    if os.path.exists(queue):
        with open(queue, "rb") as f:
            data = f.read()
        os.remove(queue)
    if data:
        for i in range(0, len(data), frame):
            os.write(fd, data[i:i + frame].ljust(frame, b"\0"))
            time.sleep(0.1)
    else:
        os.write(fd, b"\0" * frame)
        time.sleep(0.1)
