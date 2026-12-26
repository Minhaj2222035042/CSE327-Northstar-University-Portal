# NSU Room Map Popup (web frontend only)

This replaces the original Room Details and How to Get There buttons with one
**View Room Map** button. It works wherever the existing Room component is used,
including the Campus Room Finder, dashboard and class schedule. It does not add a new page,
3D view, separate directory or backend API.

## Install into your actual VS Code project

Back up or commit your project first. Extract this update into a temporary directory.
Ask Codex to merge the included frontend files. Do not overwrite newer edits in your local
project or undo the AI advisor and attendance fixes.

If using the original supplied project, run `git apply --check popup-map.patch`
then `git apply popup-map.patch` from your repository root (use the actual path to that
patch). If you have newer local edits to the same files, let Codex merge them instead.

If you applied the earlier full campus map update, use `replace-previous-explorer.patch`
instead (not both). It removes the previously added frontend explorer, 3D UI and its tests,
and replaces that interface with this popup. The patch leaves your existing backend and any
stored faculty office data alone. If the previous patch is only partially applied, ask Codex
to merge manually instead of force-applying it.

Restart the frontend:
```
cd frontend
npm run dev
```

No new dependencies, database migration, or backend changes are required.

## What appears inside the popup

- Actual room code, building, floor and their information confidence.
- A schematic campus map highlighting the building containing the selected room.
- Course, section, faculty, schedule and room-update date if recorded.
- Existing admin-verified location description, directions, landmarks, staircase, elevator,
  accessibility and walking time information (when available).
- Graceful missing-data handling and a Close button. Escape closes the native dialog.

## Map accuracy

NSU's published facts identify NAC, SAC, ADMIN and the library. The campus diagram is
schematic, not measured; the highlight is a building-level locator, not an assertion of
the exact room position. Three-digit codes can suggest a floor, and this is labeled as
estimated. Explicit administrator-supplied metadata takes priority. Ambiguous four-digit
codes are not guessed. The official NAC1011 Student Affairs record identifies its ground floor.

Sources:
- https://www.northsouth.edu/about/nsu-facts.html
- https://library.northsouth.edu/about-nsu-library/
- https://northsouth.edu/osa/osa-contact.html

### Optional precise indoor map

The popup can display an authorized verified floor plan instead of the schematic if a matching
room coordinate is configured. No genuine architectural floor plans or precise coordinates were
provided, so the default configuration is empty.

1. Put an authorized floor-plan image under `frontend/public/campus-maps/`.
2. Edit `frontend/src/services/roomMap.js`, in the `roomFloorPlans` object. Use a key
   of building code plus actual level, then add a verified flag, asset path, source label, and
   normalized room code with x and y positions measured as percentages from the left and top.
   Replace the example placeholders only after verifying the plan and coordinates.
3. The popup uses that plan and marker only when a verified entry and valid coordinate
   exist for the selected classroom; otherwise it shows the schematic.
4. Use the existing Manage classroom information admin feature for verified descriptions,
   floor numbers, walking directions and accessibility details.

## Checks

- All 77 existing/new frontend tests passed, including five new unit and component tests.
- Frontend lint passed.
- Production build passed (Vite reports an existing large-bundle warning).
- No authenticated live browser or local MySQL database was available for end-to-end testing.
