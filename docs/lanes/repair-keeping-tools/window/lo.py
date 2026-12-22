import socket,fcntl,struct,subprocess
s=socket.socket(); fcntl.ioctl(s,0x8914,struct.pack('16sh14x',b'lo',0x1|0x40))
# 8.8.8.8 lives on this loopback too (own network): a computer whose name server is a public one
a=struct.pack('16sH2s4s8x',b'lo:1',socket.AF_INET,b'\0\0',socket.inet_aton('8.8.8.8')); fcntl.ioctl(s,0x8916,a)
