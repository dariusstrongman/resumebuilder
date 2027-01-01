S="$(cd "$(dirname "$0")" && pwd -W)"; bash "$S/go.sh" states track live own direct one > "$S/all.txt" 2>&1
n=$(ls $S/res/*/out/*.txt | wc -l); b=$(cat $S/res/*/out/*.txt | grep -cE "^(BAD|STOPPED)"); w=$(cat $S/res/*/out/*.txt | grep -c "^ok what went out"); echo "files $n of 12, bad $b, right resume went out $w of 6"; [ "$n" = 12 ] && [ "$b" = 0 ] && [ "$w" = 6 ]
