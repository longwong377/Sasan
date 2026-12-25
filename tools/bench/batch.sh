# batch.sh outdir scene... : looks at scenes two at a time, in the background
S=/tmp/claude-0/s/507616518355/scratchpad; cd /home/user/Sasan; d=$S/lk/$1; shift; mkdir -p $d; rm -f $d/done.txt; export W=${W:-1120} H=${H:-630} STILL=${STILL:-10} RUN=${RUN:-3} WARN=1
printf '%s\n' "$@" | xargs -P ${JOBS:-1} -I{} timeout ${LIMIT:-560} node $S/look.cjs $d {} 2>&1 | grep -v ReadPix > $d/log.txt; echo ok > $d/done.txt
