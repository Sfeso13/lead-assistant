# Sample data

These CSVs are templates for the two Google Sheets tabs used by the workflow. They are intentionally small and fictional.

## Create the sheet

1. Create a blank Google Sheet.
2. Rename the first tab to `leads` and import [`leads.sample.csv`](leads.sample.csv).
3. Add a second tab named `properties` and import [`properties.sample.csv`](properties.sample.csv).
4. Copy the sheet ID from the URL:
   `https://docs.google.com/spreadsheets/d/<SHEET_ID>/edit`
5. Paste it into the three Google Sheets nodes in the main workflow.

## Schema notes

### `leads`

| Column | Required | Notes |
| --- | --- | --- |
| `user_id` | yes | WhatsApp number without `@s.whatsapp.net`; matching key |
| `history` | yes | JSON array of `{role, content}` objects |
| `stage` | yes | `new`, `qualifying`, or `qualified` |
| `lead_score` | yes | `cold`, `warm`, or `hot` |
| `last_message` | no | Latest inbound message |
| `intent` | no | `buy` or `rent` |
| `property_type` | no | `apartment`, `studio`, `villa`, or `office` |
| `location` | no | City or neighborhood |
| `budget` | no | Number in MAD |
| `updated_at` | no | ISO timestamp |

### `properties`

| Column | Required | Notes |
| --- | --- | --- |
| `listing_type` | yes | `rent` or `buy`; must match the lead intent |
| `type` | yes | `apartment`, `studio`, `villa`, or `office` |
| `location` | yes | Free text; substring matching is used |
| `price` | yes | Monthly rent or sale price in MAD |
| `bedrooms` | no | Number |
| `area` | no | Square meters |
| `title` | yes | Shown to the lead |
| `description` | no | Short listing copy |

Replace the sample rows with your own listings. Keep the header names exactly as shown — the Google Sheets nodes map columns by name.
