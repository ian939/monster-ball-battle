#!/usr/bin/env bash
# art-prompts.txt 의 그림을 Codex 로 그린다. 이미 있는 그림은 건너뜀. 4장씩 동시에.
#   bash tools/gen-art.sh [이름 ...]     (game 폴더에서, 이름 없으면 전부)
cd "$(dirname "$0")/.."
P=tools/art-prompts.txt
STYLE=$(grep '^STYLE ' $P | cut -d= -f2-)
BATTLE=$(grep '^BATTLE ' $P | cut -d= -f2-)
names=("$@")
[ ${#names[@]} -eq 0 ] && names=($(grep -vE '^(STYLE|BATTLE) ' $P | awk '{print $1}'))
one() {
  k=$1
  out="assets/art-src/bg-$k.png"
  [ -s "$out" ] && { echo "skip $k"; return; }
  body=$(grep "^$k " "$P" | cut -d= -f2- | sed "s/^ *BATTLE\./$BATTLE./")
  py ~/.claude/skills/codex-imagegen/scripts/gen_image.py --prompt "$body. $STYLE" --out "$out" > "tools/art-$k.log" 2>&1
  [ -s "$out" ] && echo "ok $k" || echo "FAIL $k ($(tail -n 1 tools/art-$k.log))"
}
export -f one; export P STYLE BATTLE
printf '%s\n' "${names[@]}" | xargs -P 4 -I{} bash -c 'one {}'
