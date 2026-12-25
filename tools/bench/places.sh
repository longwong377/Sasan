: "${S:?set S to your scratch folder}"; cd /home/user/Sasan/tools/forge; export RAW=$S/raw
for p in "$@"; do nice -n 4 $S/venv/bin/python -W ignore build_place.py $p 2048 24 > $S/raw/$p.log 2>&1; echo "$p $? $(date -u +%T)" >> $S/raw/done; done
