# Dashboard career actions — provisional backend contract

The dashboard's bracketed Generate Roles and Calculate Salary controls require two authenticated, versioned backend endpoints. These routes have **not** been verified against a backend implementation:

| Method | URL | JSON request | JSON response |
| --- | --- | --- | --- |
| POST | `/api/v1/career-sheet/roles/generate` | `{}` | A JSON string, e.g. `"Security Analyst, SOC Analyst"` |
| POST | `/api/v1/career-sheet/salary/calculate` | `{ "currency": "USD" }` | A JSON number, e.g. `42000` |

The authenticated backend must determine role eligibility and salary from its own authoritative evidence, not unverified client-side skills. Salary is displayed as a **calculated estimate**, distinct from the existing source-backed job-check value. Changing the currency clears the previous calculated estimate; the backend must calculate the new value when requested, not convert the old value in the browser. Responses should use `application/json` (including the quotes around JSON strings), and errors should use the existing API error envelope.

Copy Prompt is client-side and copies text based on verified non-baseline skill names. It does not persist data or certify eligibility or salary. If backend routes, return types, or prompt sourcing differ, update the typed API client and dashboard accordingly before integration.