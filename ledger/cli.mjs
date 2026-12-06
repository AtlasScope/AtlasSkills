#!/usr/bin/env node
// npx @atlasscope/ledger connect   (the package name and command come from lib/constants.mjs)
import { HELP, connect } from "./lib/connect.mjs";
import { NAME } from "./lib/constants.mjs";

const [command = "connect", ...rest] = process.argv.slice(2);
const run = async () => {
  if (command === "connect") return connect(rest);
  if (command.startsWith("-")) return connect([command, ...rest]);
  if (command === "help") return console.log(HELP);
  throw new Error(`Unknown command ${command}. Run ${NAME} connect, or ${NAME} --help.`);
};
run().catch((error) => {
  console.error(error?.message ?? error);
  process.exit(1);
});
