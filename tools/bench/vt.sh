#!/bin/bash
# runs every test file on its own, one after another, so a busy machine does not trip the time limits
cd /home/user/Sasan; S=/tmp/claude-0/s/507616518355/scratchpad; rm -f $S/vt/*
for f in test/*.test.ts; do n=$(basename $f .test.ts); npx vitest run --exclude '.claude/**' $f > $S/vt/$n.txt 2>&1; echo "$n exit $? $(grep -a 'Tests ' $S/vt/$n.txt | tr -s ' ')" >> $S/vt/sum; done; echo all >> $S/vt/sum
