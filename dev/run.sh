#!/bin/sh
# usage: test/run.sh "<services>" "<command>"
cd "$(dirname "$0")/.." && timeout 100 /home/user/fbtools/node_modules/.bin/firebase emulators:exec --only "$1" --project demo-hanami "$2" 2>&1 | grep -vE 'MOTD|EAFNOSUPPORT|JAVA_TOOL|PERMISSION_DENIED|GrpcConnection|^i |^ *$|evaluation error|false for'
