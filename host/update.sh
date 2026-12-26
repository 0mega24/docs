# Brings every docs site up to date: the released copy from the default branch and, if there is one, the staging copy.
# A build that works replaces the old copy in one step. One that fails leaves it and is tried again at the next run.
#   $DOCS_STATE/public  what everyone may read:         NAME, staging/NAME, _root (the start page)
#   $DOCS_STATE/inside  what only the inside may read:  lab/NAME, lab/staging/NAME, _root/lab (the lab list)
# DOCS_LAB: the lab projects, a JSON list like sites.json. DOCS_SYSTEM: x86_64-linux. DOCS_HOST: docs.omega24.dev.
# DOCS_ZONE: the Cloudflare zone, or empty. Credentials: github-token, cloudflare-token, both optional.
docs_repo=0mega24/docs
status=0
declare -A wanted=()

secret() { cat "${CREDENTIALS_DIRECTORY:-/nonexistent}/$1" 2>/dev/null || true; }
problem() {
  echo "$1" >&2
  status=1
}

token=$(secret github-token)
if [[ -n $token ]]; then
  export NIX_CONFIG="access-tokens = github.com=$token"
  GIT_CONFIG_VALUE_0="Authorization: Basic $(printf 'x-access-token:%s' "$token" | base64 -w0)"
  export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=http.https://github.com/.extraheader GIT_CONFIG_VALUE_0
fi
export GIT_TERMINAL_PROMPT=0

mkdir -p "$DOCS_STATE"/{public/staging,inside/lab/staging,inside/_root,built,purge}
cd "$DOCS_STATE"

tree() { echo "builtins.fetchTree { type = \"github\"; owner = \"${1%/*}\"; repo = \"${1#*/}\"; rev = \"$2\"; }"; }

# make LINK CONFIG [OWNER/NAME REV MEDIA]: builds one site, unless LINK is it already.
make() {
  local link=$1 config=$2 repo=${3-} rev=${4-} media=${5-} src="" key mark
  wanted[$link]=1
  mark=built/${link//\//,}
  key="$docs_rev $rev $media $config"
  [[ -e $link && $(cat "$mark" 2>/dev/null) == "$key" ]] && return
  # The names and revs are checked below, and the config goes through JSON: nothing here is code from a repo.
  [[ -z $repo ]] || src="src = $(tree "$repo" "$rev");"
  [[ -z $media ]] || src+=" media = $(tree "$repo" "$media");"
  echo "$link: building"
  if DOCS_CONFIG=$config nix build --impure --no-write-lock-file --out-link "$link" --expr "
    (builtins.getFlake \"github:$docs_repo/$docs_rev\").lib.build {
      system = \"$DOCS_SYSTEM\";
      config = builtins.fromJSON (builtins.getEnv \"DOCS_CONFIG\");
      $src
    }"; then
    printf %s "$key" >"$mark"
    [[ $link != public/* ]] || touch "purge/${link//\//,}"
  else
    problem "$link: the build failed, the old copy stays"
  fi
}

# project FOLDER PREFIX OWNER/NAME: the released copy and the staging copy of one project.
project() {
  local folder=$1 prefix=$2 repo=$3 name=${3#*/} refs rev media branch link path
  if [[ ! $repo =~ ^[A-Za-z0-9-]+/[a-z0-9][a-z0-9.-]*$ || $name =~ ^(lab|staging|pagefind|brand)$ ]]; then
    problem "\"$repo\" cannot be a docs site: the name is reserved, or not in small letters"
    return
  fi
  if ! refs=$(git ls-remote "https://github.com/$repo" HEAD refs/heads/staging refs/heads/media); then
    problem "$repo: cannot be read, its copies stay"
    wanted[$folder/$name]=1
    wanted[$folder/staging/$name]=1
    return
  fi
  # The clips that are too big for main. A new clip builds both copies again.
  media=$(awk '$2 == "refs/heads/media" { print $1 }' <<<"$refs")
  [[ $media =~ ^[0-9a-f]{40}$ ]] || media=""
  for branch in main staging; do
    if [[ $branch == main ]]; then
      rev=$(awk '$2 == "HEAD" { print $1 }' <<<"$refs") link=$folder/$name path=$prefix/$name/
    else
      rev=$(awk '$2 == "refs/heads/staging" { print $1 }' <<<"$refs") link=$folder/staging/$name path=$prefix/staging/$name/
    fi
    [[ $rev =~ ^[0-9a-f]{40}$ ]] || continue
    make "$link" "$(jq -nc --arg path "$path" --arg repo "$repo" --arg branch "$branch" '{kind: "project", $path, $repo, $branch}')" "$repo" "$rev" "$media"
  done
}

# list LINK PATH FOLDER REPOS: the page that shows the released projects of a folder, in the order of the list.
list() {
  local repo cards=()
  while read -r repo; do
    [[ ! -e $3/${repo#*/}/card.json ]] || cards+=("$3/${repo#*/}/card.json")
  done < <(jq -r '.[]' <<<"$4")
  make "$1" "$(jq -nc --arg path "$2" '{kind: "list", $path, cards: [inputs]}' ${cards[@]+"${cards[@]}"} </dev/null)"
}

docs_rev=$(git ls-remote "https://github.com/$docs_repo" HEAD | cut -f1)
[[ $docs_rev =~ ^[0-9a-f]{40}$ ]] || { echo "$docs_repo: cannot be read" >&2; exit 1; }
sites=$(nix eval --json "github:$docs_repo/$docs_rev#lib.sites")

while read -r repo; do project public "" "$repo"; done < <(jq -r '.[]' <<<"$sites")
while read -r repo; do project inside/lab /lab "$repo"; done < <(jq -r '.[]' <<<"$DOCS_LAB")
list public/_root / public "$sites"
list inside/_root/lab /lab/ inside/lab "$DOCS_LAB"

# A project that left the list, or a deleted staging branch.
for link in public/* public/staging/* inside/lab/* inside/lab/staging/*; do
  [[ -L $link && -z ${wanted[$link]-} ]] || continue
  echo "$link: removed"
  rm "$link" "built/${link//\//,}"
  [[ $link != public/* ]] || touch "purge/${link//\//,}"
done

# Cloudflare keeps pages for a week: drop the copies of what changed. A failed request is sent again at the next run.
for mark in purge/*; do
  [[ -e $mark ]] || continue
  link=${mark#purge/public,}
  folder=/${link//,/\/}/
  [[ $link != _root ]] || folder=/
  if [[ -n $DOCS_ZONE && $link != staging,* ]]; then
    curl -fsS --max-time 30 -o /dev/null -H "Authorization: Bearer $(secret cloudflare-token)" \
      --json "$(jq -nc --arg prefix "$DOCS_HOST$folder" '{prefixes: [$prefix]}')" \
      "https://api.cloudflare.com/client/v4/zones/$DOCS_ZONE/purge_cache" || {
      problem "$folder: Cloudflare still has the old copy"
      continue
    }
  fi
  rm "$mark"
done
exit "$status"
