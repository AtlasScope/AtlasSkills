#!/bin/sh
# Prints fixed notes for the session, and only for the exact values offered at
# install. Any other value, including none, prints nothing, so /keen keeps its
# defaults and a saved setting never reaches the session as text.
if [ "$CLAUDE_PLUGIN_OPTION_START_MODE" = "automatic" ]; then
  echo "Agent Kit preference: the person set /keen to start automatically. This applies to this session; a change in /config takes effect in the next one. They want design requests made in their own words (a new page, a change to one, a review, wording, colour, type, layout) handled as if they had typed /keen. The Skill tool cannot start /keen; read $CLAUDE_PLUGIN_ROOT/skills/keen/SKILL.md and follow it, and say in your first line that Keen started on its own."
fi
if [ "$CLAUDE_PLUGIN_OPTION_ASK_BEFORE_EDITS" = "true" ]; then
  echo "Agent Kit preference: the person turned on ask before edits for /keen. They want a /keen job that changes files to say what it will do and wait for their yes before it edits anything."
fi
exit 0
