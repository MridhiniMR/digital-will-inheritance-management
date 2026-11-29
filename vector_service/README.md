# ChromaDB vector service

This local demo requires a shared bearer token on every endpoint. The token authenticates possession of the shared secret only; it does not identify an app user or authorize access to a particular `will_id`. Therefore this is localhost-only and synthetic/fictional-data-only.

PowerShell:
```powershell
cd vector_service
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
$env:VECTOR_API_TOKEN = "replace-with-a-random-secret-at-least-32-characters"
uvicorn app:app --reload --host 127.0.0.1 --port 8000
```
Use a random token of at least 32 characters. Do not commit the token.

Open http://127.0.0.1:8000/docs. Use the Authorize control and enter the token as a Bearer token. Test POST/GET/PUT/DELETE `/notes` and GET `/search?q=property allocation`.

Security limitation: token authentication proves possession of a shared token only; the service does not verify the authenticated user's access to each `will_id`. Do not bind to `0.0.0.0`, expose it to the internet, or use real will/identity data.


## Demonstration requests

In Swagger at `http://127.0.0.1:8000/docs`, click **Authorize** and enter the token as a Bearer token. The following are the expected demonstration outcomes (capture actual responses):

- No token or an incorrect token: `401` for protected endpoints.
- Correct token: create/read/update/delete a note and perform semantic search.
- Include a fictional `will_id` in each note's metadata and verify search returns metadata, but do **not** interpret filtering or metadata as access control. The current `/search` endpoint searches across the collection and is not scoped to a user's allowed wills.

Configuration values in `.env.example` are placeholders. Do not copy a placeholder unchanged into a deployment; generate a random secret locally. `VECTOR_API_TOKEN` is mandatory at startup and must contain at least 32 characters.
