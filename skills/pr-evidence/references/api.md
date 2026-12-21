# Backend / API capture

The evidence for a backend change is the real request and the real response from a running server. Show each case the PR adds or changes.

## Run the server

- Run the PR branch locally, or use a deploy of the branch (staging, preview).
- Get a test token for a test account. Ask the user if you cannot get one from the project's seed or test config. Never use a production token.
- Export the token in the shell only: `export API_AUTH="Bearer <token>"`. The capture script never writes it.

## Capture each case

```bash
<skill>/scripts/api-capture.sh <folder>/<n>-<case>.md POST https://<host>/api/v1/<path> '{"email":"qa+1@example.com"}'
```

- The script writes the method, the path (without the host), the status, the time, the request body and the response body.
- It replaces the values of keys like `token`, `password`, `secret`, `authorization`, `apiKey`, `otp`, `cookie`, `session` and `jwt` with `[REDACTED]`.
- It also removes the `API_AUTH` value wherever it appears, for example when a server sends the token back.
- It cuts the response at 60 lines. Set `MAX_LINES` for a different limit.
- Read every `.md` file before you put it in the PR. Remove anything else that is private, such as real names, phone numbers or internal hosts.

Capture these cases when the PR touches them:

| Case | Example status |
| --- | --- |
| Success | 200, 201, 204 |
| Validation error | 400, 422 |
| No auth or wrong role | 401, 403 |
| Missing record | 404 |
| Conflict or duplicate | 409 |

## Other evidence

- **Data change:** show the record before and after the call, with a query or a follow-up `GET`.
- **Tests:** show the test command and its summary line, for example `12 passed`. Name the test that covers the change.
- **Logs:** show the log lines for a background job or an event, with secrets removed.
- **Migration:** show the migration command output on a local database.

## In the PR

Paste the `.md` captures into the Evidence section in case order. Each capture is a `<details>` block, so the PR stays short. A backend PR needs no screenshots. Use one screenshot only when a UI shows the result.
