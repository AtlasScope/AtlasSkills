# In a cloud session

A remote machine's local server is out of the user's reach. Read the project, `new`, fill `project.js` and `check` as
usual; then `node <skill>/scripts/studio.mjs cloud <dir>` writes `<dir>/cloud.html`. Publish it with the Artifact tool
(capabilities `{"db": {}}`); it is private to the user.

There is no `wait`: the page saves picks and requests in its own store and copies a message to paste. When the user
pastes one or says "check the studio", read the `requests` collection (each has `kind`: `more`, `module`, `spec` or
`error`), handle it as `references/more.md` says, delete what you handled, run `check` and `cloud` again and publish
the same path. Fonts load there only from Google Fonts.

This path has not been proven end to end. If publishing or the store is not available, give the user `index.html` to
open as a file; it works offline with copy and paste.
