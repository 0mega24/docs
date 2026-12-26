# The `docs` command: a live preview or a full check of any project folder, with the look and the checks of the server.
{ pkgs }:
pkgs.writeShellApplication {
  name = "docs";
  runtimeInputs = [
    pkgs.nodejs
    pkgs.git
  ];
  text = ''
    usage="usage: docs [preview|check] [FOLDER]   a project folder with docs/site.json, by default this one"
    mode=preview
    case ''${1-} in
      preview | check) mode=$1; shift ;;
      -h | --help) echo "$usage"; exit ;;
    esac
    folder=$(realpath -- "''${1-.}")
    if [[ $# -gt 1 || ! -f $folder/docs/site.json ]]; then
      echo "docs: no docs/site.json in $folder" >&2
      echo "$usage" >&2
      exit 2
    fi
    # "git@github.com:owner/name.git" or "https://github.com/owner/name" -> owner/name
    repo=$(git -C "$folder" remote get-url origin 2>/dev/null | sed -E 's#^.*github\.com[:/]##; s#\.git$##' || true)
    name=''${repo##*/}
    work=$(mktemp -d)
    watcher=
    trap '[[ -z $watcher ]] || kill "$watcher" 2>/dev/null || true; rm -rf "$work"' EXIT
    cp -r ${../site}/. "$work"
    chmod -R u+w "$work"
    export ASTRO_TELEMETRY_DISABLED=1 DOCS_SRC=$folder
    DOCS_CONFIG_JSON=$(node -p 'JSON.stringify({ kind: "project", path: process.argv[1], repo: process.argv[2], branch: "main" })' "/''${name:-preview}/" "''${repo:-owner/preview}")
    export DOCS_CONFIG_JSON
    cd "$work"
    npm ci --ignore-scripts --no-audit --no-fund --silent
    node sync.mjs
    if [[ $mode == check ]]; then
      npx astro build
      echo "docs: this project is ready for the site"
    else
      node sync.mjs --watch &
      watcher=$!
      # --ignore-lock: else Astro moves to the background when an agent runs it, and the exit trap deletes its folder.
      npx astro dev --ignore-lock
    fi
  '';
}
