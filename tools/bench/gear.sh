# gear.sh parts... : one after another in the background, each logged
S=/tmp/claude-0/s/507616518355/scratchpad; cd /home/user/Sasan/tools/forge; export SEWN=/tmp/claude-0/sewn NUMBA_NUM_THREADS=3; rm -f $S/gear.done
for n in "$@"; do $S/venv/bin/python -W ignore build_gear.py $n; done > $S/gear.log 2>&1; echo ok > $S/gear.done
