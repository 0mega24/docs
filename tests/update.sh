# Tests host/update.sh with a git, a nix and a curl that only pretend. Usage: bash tests/update.sh
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work"/{bin,refs,store}
A=$(printf 'a%.0s' {1..40}) B=$(printf 'b%.0s' {1..40}) C=$(printf 'c%.0s' {1..40})

# refs/OWNER,NAME is what `git ls-remote` answers; no file: the repo cannot be read.
cat >"$work/bin/git" <<'S'
#!/usr/bin/env bash
[[ $1 == ls-remote ]] || exit 9
repo=${2#https://github.com/}
cat "$WORK/refs/${repo/\//,}" 2>/dev/null || { echo "cannot read $repo" >&2; exit 128; }
S
# `nix build` makes a site that holds its config, or fails for a rev in $WORK/broken.
cat >"$work/bin/nix" <<'S'
#!/usr/bin/env bash
if [[ $1 == eval ]]; then cat "$WORK/sites.json"; exit; fi
while [[ $# -gt 0 ]]; do case $1 in --out-link) link=$2; shift ;; --expr) expr=$2; shift ;; esac; shift; done
echo "$link" >>"$WORK/builds"
echo "$expr" >"$WORK/expr"
if [[ -s $WORK/broken ]] && grep -qf "$WORK/broken" <<<"$expr"; then exit 1; fi
out=$(mktemp -d "$WORK/store/XXXX")
jq . <<<"$DOCS_CONFIG" >"$out/config.json"
jq '{title: .path, path}' <<<"$DOCS_CONFIG" >"$out/card.json"
ln -sfn "$out" "$link"
S
cat >"$work/bin/curl" <<'S'
#!/usr/bin/env bash
[[ ! -e $WORK/offline ]] || exit 7
while [[ $# -gt 0 ]]; do case $1 in --json) echo "$2" >>"$WORK/purged"; shift ;; esac; shift; done
S
chmod +x "$work"/bin/*

run() {
  rm -f "$work"/{builds,purged}
  touch "$work"/{builds,purged}
  WORK=$work PATH=$work/bin:$PATH DOCS_STATE=$work/state DOCS_LAB=${LAB-'["me/secret"]'} DOCS_SYSTEM=x86_64-linux \
    DOCS_HOST=docs.test DOCS_ZONE=zone bash -euo pipefail "$here/../host/update.sh" >"$work/log" 2>&1
}
is() { [[ $2 == "$3" ]] || { printf 'FAILED: %s\n  is:     %s\n  wanted: %s\n' "$1" "$2" "$3"; cat "$work/log"; exit 1; }; }
built() { sort "$work/builds" | xargs; }
paths() { jq -r '[.cards[].path] | join(" ")' "$work/state/$1/config.json"; }
ref() { printf '%s\tHEAD\n' "$2" >"$work/refs/$1"; [[ -z ${3-} ]] || printf '%s\trefs/heads/staging\n' "$3" >>"$work/refs/$1"; }

echo '["me/one","me/two"]' >"$work/sites.json"
ref 0mega24,docs "$A"; ref me,one "$A" "$B"; ref me,two "$A"; ref me,secret "$A" "$B"

run; is 'the first run builds all' "$(built)" 'inside/_root/lab inside/lab/secret inside/lab/staging/secret public/_root public/one public/staging/one public/two'
is 'the start page has the public projects only' "$(paths public/_root)" '/one/ /two/'
is 'the lab list has the lab projects' "$(paths inside/_root/lab)" '/lab/secret/'
is 'no lab name is in the public folder' "$(grep -rls secret "$work"/state/public/*/ "$work"/state/public/staging/*/ || true)" ''
is 'a staging build knows its branch' "$(jq -r '.path + .branch' "$work/state/public/staging/one/config.json")" '/staging/one/staging'
is 'each public site is cleared, the lab and staging never' "$(jq -r '.prefixes[]' "$work/purged" | sort | xargs)" 'docs.test/ docs.test/one/ docs.test/two/'

run; is 'nothing new, nothing built' "$(built)" ''
is 'and nothing cleared' "$(cat "$work/purged")" ''

ref me,one "$C" "$B"; run; is 'a push builds that copy alone' "$(built)" 'public/one'

printf '%s\trefs/heads/media\n' "$C" >>"$work/refs/me,two"; run; is 'a new clip builds the site again' "$(built)" 'public/two'
is 'with the files of the branch' "$(grep -o "media = .*repo = \"two\"; rev = \"$C\"" "$work/expr" | wc -l)" 1
ref me,two "$A"; run; is 'and without the branch once more' "$(built) $(grep -c 'media = ' "$work/expr" || true)" 'public/two 0'

echo "$B" >"$work/broken"; old=$(readlink "$work/state/public/two"); ref me,two "$B"
if run; then echo 'FAILED: a broken build must be reported'; exit 1; fi
is 'a broken build leaves the old copy' "$(readlink "$work/state/public/two")" "$old"
rm "$work/broken"; run; is 'and is tried again' "$(built)" 'public/two'

touch "$work/offline"; ref me,two "$C"; if run; then echo 'FAILED: a failed clear must be reported'; exit 1; fi
rm "$work/offline"; run; is 'a failed clear is sent again' "$(jq -r '.prefixes[]' "$work/purged")" 'docs.test/two/'

mv "$work/refs/me,one" "$work/kept"; if run; then echo 'FAILED: an unreadable repo must be reported'; exit 1; fi
is 'an unreadable repo keeps both copies' "$(ls -d "$work"/state/public/one "$work"/state/public/staging/one | wc -l)" 2
mv "$work/kept" "$work/refs/me,one"

ref me,one "$C"; run; is 'a deleted staging branch takes its copy away' "$(ls "$work/state/public/staging")" ''
echo '["me/two","me/one"]' >"$work/sites.json"; run; is 'the start page keeps the order of the list' "$(paths public/_root)" '/two/ /one/'
echo '["me/two"]' >"$work/sites.json"; run; is 'a project that left the list is gone' "$(ls "$work/state/public" | xargs)" '_root staging two'
is 'and cleared' "$(jq -r '.prefixes[]' "$work/purged" | sort | xargs)" 'docs.test/ docs.test/one/'

ref me,lab "$A"; echo '["me/two","me/lab","x/$(id)","me/a\"b"]' >"$work/sites.json"
if run; then echo 'FAILED: a bad name must be reported'; exit 1; fi
is 'a reserved or odd name is refused' "$(built)$(grep -c 'cannot be a docs site' "$work/log")" 3
rm "$work/refs/0mega24,docs"; if run; then echo 'FAILED: no list, no run'; exit 1; fi
is 'without the list nothing changes' "$(ls "$work/state/public" | xargs)" '_root staging two'
echo 'update: all good'
