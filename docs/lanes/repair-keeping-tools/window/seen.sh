# outside addresses and names looked up, from the strace
f=$T/run/$1.strace
echo "--- connects to anything but this computer"; grep -E 'connect\(.*AF_INET' $f | grep -vE '127\.0\.0\.1|"::1"|port=htons\(53\)' | grep -oE 'AF_INET.*' | sort | uniq -c | sort -rn | head -20
echo "--- loopback ports"; grep -E 'connect\(.*AF_INET' $f | grep -E '127\.0\.0\.1|"::1"|port=htons\(53\)' | grep -oE 'port=htons\([0-9]+' | sort | uniq -c | sort -rn | head
echo "--- sends to outside"; grep -E 'send(to|msg|mmsg)\(.*AF_INET' $f | grep -vE '127\.0\.0\.1|"::1"|port=htons\(53\)' | cut -c1-260 | head -20
