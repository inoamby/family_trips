# RV Planner itineraries

The planner loads `index.json`, then the selected itinerary file. A file is not in the Trip menu until its ID is listed in the manifest. Use `?trip=its-id` to link to one itinerary, or omit the parameter to open the default trip. Itineraries are viewable without connecting to Firebase.

## Add a trip

1. Follow the structure in `euro-rv-2027.json`. Use a new stable lowercase ID with digits or single hyphens if needed, at most 80 characters. Name the file `<id>.json` and match its top-level `id`. Set `version: 1`, a display `title`, a `dateLabel` and a nonempty `camps` array. Don't change the ID to rename a trip and don't reuse an old ID. Checklist item keys use camp, day, option and packing-list positions, so preserve those positions once a trip is in use.
2. Each camp needs a unique `id`, name and mapped `campSite`, and at least one day. Each day needs `dayLabel` and two complete options. Groups like `hospital`, `flight`, `rental` and `emergency` are optional. See the example for field names; use credential-free HTTPS links. Keep Firebase configuration, legacy pairing codes, member emails, private confirmations and checklist state out of itinerary JSON.
3. Add `{ "id": "its-id", "label": "Menu label" }` to `trips` in `index.json`. Change `defaultTripId` only if you intend to change what opens without a URL parameter.
4. Run `node --test RV_August_2027/tests/itineraries.test.mjs` from the repo root, then open the trip in a browser. The unit test validates every listed file. Browser tests use synthetic options that aren't in the deployed menu.

## Family checklist

In Menu, explicitly choose the family project already set up in Groceries and sign in with the same Google account, if asked. Itinerary files and cloud checklists are separate. Without verified cloud access, the checklists are read-only and progress isn't stored in the browser. Images and weather may use a local display cache; it is not checklist state and this does not guarantee an offline reload.

The family owner can grant or revoke RV checklist access for an existing grocery member. This covers all current and future trips in that family project. A grocery invitation alone does not give RV access; RV grant/revocation does not change the person's grocery access. Checklist changes are saved separately for each itinerary ID.

The old RV pairing ID is not an itinerary ID or a shared-account grant. The new checklist starts empty and is created on its first successful save. The old checklist is not read, copied, overwritten or deleted.
