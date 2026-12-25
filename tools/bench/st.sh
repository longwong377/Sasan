# st.sh name views kit... : studio sheet of the live game, in the background
S=/tmp/claude-0/s/507616518355/scratchpad; cd /home/user/Sasan; n=$1; v=$2; shift 2; rm -f $S/st/$n.log; PORT=5199 W=${W:-500} H=${H:-800} SS=2 timeout 600 node tools/studio.cjs $S/st/$n.jpg $v "$@" > $S/st/$n.tmp 2>&1; mv $S/st/$n.tmp $S/st/$n.log; cat $S/st/$n.log
