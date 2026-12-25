#!/bin/bash
# every test file on its own, three at a time
cd /home/user/Sasan; : "${S:?}"; rm -f $S/vt/*; export S
ls test/*.test.ts | xargs -P 3 -I{} bash -c 'n=$(basename {} .test.ts); npx vitest run --exclude ".claude/**" {} > $S/vt/$n.txt 2>&1; echo "$n exit $? $(grep -a "Tests " $S/vt/$n.txt | tr -s " ")" >> $S/vt/sum'; echo all >> $S/vt/sum
