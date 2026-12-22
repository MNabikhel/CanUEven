#!/bin/bash
# go.sh <bridge folder> <data folder> <label> <seconds> [electron args]; inside its own network, only 127.0.0.1
T=${T:?a folder holding run/ (these files) and fetch/ (npm i electron there)}; B=$1 D=$2 L=$3 S=$4; shift 4
python3 -I $T/run/lo.py
rm -f $T/run/$L.*; mkdir -p $D
for v in $(env -0 | tr '\n\0' ' \n' | cut -d= -f1 | grep -iE 'proxy|^AWS|TOKEN|CLAUDE|^CCR|^GH_|^GITHUB|^NODE_'); do unset $v; done
export HOME=$D/home XDG_CONFIG_HOME=$D/home/.config; mkdir -p $HOME
node $T/run/proxy.mjs 9099 $T/run/$L.proxy > /dev/null & P=$!
echo nameserver ${NS:-127.0.0.1} > $D/resolv.conf; mount --bind $D/resolv.conf /etc/resolv.conf; node $T/run/dns.mjs $T/run/$L.proxy &
Xvfb :77 -screen 0 1200x900x24 > /dev/null 2>&1 & X=$!
sleep 1
[ -n "$NOENV" ] || export http_proxy=http://127.0.0.1:9099 https_proxy=http://127.0.0.1:9099 HTTP_PROXY=http://127.0.0.1:9099 HTTPS_PROXY=http://127.0.0.1:9099 NO_PROXY=127.0.0.1,localhost
export DISPLAY=:77 START_LM_STUDIO=0 DATA_DIR=$D G2_NO_CONFIRM=1 PORT=18787
ST=""; which strace > /dev/null && ST="strace -f -qq -e trace=connect,sendto,sendmsg,sendmmsg -s 200 -o $T/run/$L.strace"
$ST $T/fetch/node_modules/electron/dist/electron --no-sandbox --remote-debugging-port=9222 "$@" $B > $T/run/$L.out 2>&1 & E=$!
node $T/run/type.mjs 9222
sleep $S
pkill -TERM -P $E 2>/dev/null; kill $E 2>/dev/null; sleep 3; kill $X $P 2>/dev/null
echo "--- asked of the proxy ($L)"; cat $T/run/$L.proxy 2>/dev/null | sort -k2 | uniq -c -f1
