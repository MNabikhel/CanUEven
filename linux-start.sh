#!/bin/bash
# Starts CanUEven on Linux: see "First start on Linux" in docs/guide.md.
# The steps are the same as on a Mac, so they are written down once, in mac-start.command.
folder=$(dirname "$(readlink -f "$0")")
if [ -f "$folder/mac-start.command" ]; then exec bash "$folder/mac-start.command" "$@"; fi
echo "This file was started without the rest of CanUEven.
If you opened the ZIP: unpack all of it, and start the file in the new folder.
If you moved or copied this file: put it back in the CanUEven folder and start it there."
read -r -p "Press Return to close this window. " _
exit 1
