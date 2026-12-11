import os, sys, time
fifo = "/tmp/mic.fifo"; q = "/tmp/feed_queue.pcm"
fd = os.open(fifo, os.O_WRONLY)
frame = 3200  # 100 ms at 16 kHz s16le mono
while True:
    data = b""
    if os.path.exists(q):
        with open(q, "rb") as f: data = f.read()
        os.remove(q)
    if data:
        for i in range(0, len(data), frame):
            os.write(fd, data[i:i+frame].ljust(frame, b"\0")); time.sleep(0.1)
    else:
        os.write(fd, b"\0" * frame); time.sleep(0.1)
