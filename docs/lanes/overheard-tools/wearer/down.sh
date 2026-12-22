#!/bin/bash
cd "$(dirname "$0")"; for x in "$@"; do p=$(cat run/$x.pid); kill -- -$p 2>/dev/null || kill $p; done
