# Shared helpers for the app scripts. Source it: . "$KIT/apps/common/cfg.sh"
# GAME = the game repo root (has studio.config.json), KIT = the studio-kit folder.
GAME=${GAME:-$(pwd)}
CFG="$GAME/${STUDIO_CONFIG:-studio.config.json}"
[ -f "$CFG" ] || { echo "Missing $CFG" >&2; exit 1; }
# cfg <dotted.path> [default]  -> value from studio.config.json (arrays come out comma separated)
cfg(){ node -e '
  const c=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8"));
  let v=process.argv[2].split(".").reduce((o,k)=>o==null?undefined:o[k],c);
  if(v===undefined||v===null||v==="")v=process.argv[3]||"";
  process.stdout.write(Array.isArray(v)?v.join(","):String(v));' "$CFG" "$1" "${2:-}"; }
# The apps' launch background: the Studio.grane intro's #0E1330 when "intro" is on (so start -> intro has no flash),
# otherwise "background".
launch_bg(){ if [ "$(cfg intro)" = "true" ]; then printf '#0E1330'; else cfg background '#000000'; fi; }
