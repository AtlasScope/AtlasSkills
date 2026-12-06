// Every name the outside world sees. Renaming the product means changing this file, then the few JSON files that
// cannot import it (package.json, .claude-plugin/plugin.json, .mcp.json, the catalogs); tests/names.test.mjs fails
// until those agree with this file. hook.mjs imports it, so connect copies it next to the hook.
export const PRODUCT = "AtlasScope"; // shown to people
export const NAME = "atlasscope"; // command, plugin, skill and MCP server name
export const PACKAGE = "atlasscope"; // npm package: npx atlasscope connect
export const CONFIG_DIR = ".atlasscope"; // ~/.atlasscope/config.json holds keys (mode 600), the hook and its log
export const DEFAULT_URL = "https://app.atlasscope.dev";
export const ENV = "ATLASSCOPE"; // ATLASSCOPE_KEY, ATLASSCOPE_URL, ATLASSCOPE_ACCOUNT
export const MARKETPLACE = "atlasscope"; // the Claude Code plugin is atlasscope@atlasscope
export const MARKETPLACE_REPO = "AtlasScope/atlasskills"; // claude plugin marketplace add <this>
