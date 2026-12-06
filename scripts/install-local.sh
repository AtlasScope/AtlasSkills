#!/usr/bin/env bash
# Points Claude Code, Codex and Cursor at this clone, so edits show up in the next session
# without pushing first. Safe to rerun; rerun after adding or removing a skill. Mac and Linux.
#
#   Claude Code  registers this clone as the atlasscope catalog and installs the plugin as
#                atlasskills@atlasscope, the same ID repos enable for cloud sessions. Claude Code keeps
#                its own copy of the plugin, so the script reinstalls it whenever the clone changes
#                (commits or uncommitted edits)
#   Codex        registers this clone as a local plugin catalog and adds the plugin
#   Cursor       links each skill folder into ~/.cursor/skills
#
# It also removes what AtlasSkills used to be, installed from the old agent-kit catalog: the five
# kits (design-kit, motion-kit, engineering-kit, experience-architecture, working-style) and the
# agent-kit plugin, so a session never loads a command twice.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
old=(design-kit motion-kit engineering-kit experience-architecture working-style agent-kit)
cursor_dir="${CURSOR_SKILLS_DIR:-$HOME/.cursor/skills}"

link() { # link <source> <target>; replaces only an existing link, never a real folder
  local src="$1" dst="$2"
  if [ -L "$dst" ]; then
    [ "$(readlink "$dst")" = "$src" ] && return 0
  elif [ -e "$dst" ]; then echo "Skipping $dst: a real folder is there, not a link" >&2; return 0
  fi
  # -n replaces an existing link and never follows it into the skill folder, so two session starts
  # running this at once cannot leave a link inside a skill.
  ln -sfn "$src" "$dst" 2>/dev/null || [ "$(readlink "$dst")" = "$src" ]
}

if command -v claude >/dev/null 2>&1; then
  claude plugin marketplace list 2>/dev/null | grep -q "Folder ($root)" || claude plugin marketplace add "$root" >/dev/null
  for p in "${old[@]}"; do claude plugin uninstall "$p@agent-kit" --scope user >/dev/null 2>&1 || true; done
  stamp="$HOME/.claude/plugins/data/atlasskills-local.stamp"
  now="$( { git -C "$root" rev-parse HEAD; git -C "$root" status --porcelain=v1 --untracked-files=all; git -C "$root" diff HEAD; } | shasum | cut -d' ' -f1)"
  if [ "$(cat "$stamp" 2>/dev/null)" != "$now" ]; then
    claude plugin uninstall "atlasskills@atlasscope" --scope user --keep-data >/dev/null 2>&1 || true
    if claude plugin install "atlasskills@atlasscope" --scope user >/dev/null; then
      mkdir -p "$(dirname "$stamp")" && echo "$now" > "$stamp"
      echo "Claude Code: reinstalled atlasskills@atlasscope from this clone"
    else
      echo "Claude Code: could not install atlasskills@atlasscope" >&2
    fi
  else
    echo "Claude Code: atlasskills already matches this clone"
  fi
fi

if command -v codex >/dev/null 2>&1; then
  codex plugin marketplace add "$root" >/dev/null 2>&1 || true
  for p in "${old[@]}"; do codex plugin remove "$p@agent-kit" >/dev/null 2>&1 || true; done
  codex plugin add "atlasskills@atlasscope" >/dev/null 2>&1 || echo "Codex: could not add atlasskills@atlasscope" >&2
  echo "Codex: atlasscope catalog points at this clone"
fi

if [ -d "$HOME/.cursor" ]; then
  mkdir -p "$cursor_dir"
  # Links this script made for skills that no longer exist would dangle; remove those.
  for l in "$cursor_dir"/*; do
    if [ -L "$l" ] && [ ! -e "$l" ]; then case "$(readlink "$l")" in "$root"/*) rm "$l" ;; esac; fi
  done
  for s in "$root/plugin/skills"/*/; do link "${s%/}" "$cursor_dir/$(basename "$s")"; done
  echo "Cursor: skills linked into $cursor_dir"
fi
