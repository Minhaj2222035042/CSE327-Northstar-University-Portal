// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PortalContext } from "../../src/context/portalContext.js";
import { Finder } from "../../src/pages/Rooms.jsx";

afterEach(cleanup);
const section = { id: "test", code: "QA1", active: true, room: "R 02", section: "1", facultyId: "F",
  classroom: { building: "Fixture Hall", floor: "2", start: "Fixture entrance", steps: ["Test instruction"] } };

for (const facultyId of [undefined,"F"]) {
  test("room lookup and directions for " + (facultyId ? "faculty" : "student"), async () => {
    const user = userEvent.setup();
    const data = { sections: [section,{...section,id:"other",code:"QA2",facultyId:"G",classroom:null}] };
    render(<PortalContext.Provider value={{data}}><Finder facultyId={facultyId} /></PortalContext.Provider>);
    expect(screen.getAllByText("Room Details")).toHaveLength(facultyId ? 1 : 2);
    const input = screen.getByLabelText("Search classrooms");
    for (const term of ["missing","QA1","R02","hall"]) {
      await user.clear(input);
      await user.type(input,term);
      expect(Boolean(screen.queryByText("No matching sections."))).toBe(term === "missing");
    }
    await user.selectOptions(screen.getByLabelText("floor"), "2");
    const dialog = document.querySelector("dialog");
    dialog.showModal = vi.fn();
    await user.click(screen.getByRole("button",{name:/How to Get There/}));
    expect(dialog.showModal).toHaveBeenCalled();
    expect(dialog.textContent).toContain("Test instruction");
  });
}
