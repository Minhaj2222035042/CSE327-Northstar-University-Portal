// @vitest-environment jsdom
import {afterEach,expect,test,vi} from "vitest";
import {cleanup,render,screen,within} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {Room} from "../../src/pages/Rooms.jsx";

afterEach(cleanup);
test("one popup opens on request with selected room, highlighted building and saved directions",async()=>{
  const user=userEvent.setup();
  const {container}=render(<Room section={{room:"SAC402",code:"CSE327",section:"1",title:"Software Engineering",facultyName:"Faculty Example",schedule:"Sun 10:00",classroom:{building:"SAC",floor:"4",start:"Verified starting location",steps:["Verified sample step"],elevator:"Verified elevator note"}}}/>);
  const dialog=container.querySelector("dialog");
  dialog.showModal=vi.fn(()=>dialog.setAttribute("open",""));
  dialog.close=vi.fn(()=>{dialog.removeAttribute("open");dialog.dispatchEvent(new Event("close"));});
  expect(container.querySelector('[role="img"]')).toBeNull();
  await user.click(screen.getByRole("button",{name:"View Room Map"}));
  expect(dialog.showModal).toHaveBeenCalledTimes(1);
  expect(within(dialog).getByRole("img",{name:/South Academic Building highlighted for SAC402/})).toBeTruthy();
  expect(within(dialog).getByText("Verified sample step")).toBeTruthy();
  expect(within(dialog).getByText("Verified elevator note")).toBeTruthy();
  expect(within(dialog).getByText("Faculty Example")).toBeTruthy();
  await user.click(within(dialog).getByRole("button",{name:"Close"}));
  expect(dialog.hasAttribute("open")).toBe(false);
  expect(container.querySelector('[role="img"]')).toBeNull();
  await user.click(screen.getByRole("button",{name:"View Room Map"}));
  expect(dialog.showModal).toHaveBeenCalledTimes(2);
});
test("unknown room never highlights a random building or invents its floor",async()=>{
  const user=userEvent.setup();
  const {container}=render(<Room section={{room:"R05",code:"MAT130",classroom:{accessibility:"Step-free access"}}}/>);
  const dialog=container.querySelector("dialog");
  dialog.showModal=vi.fn(()=>dialog.setAttribute("open",""));
  await user.click(screen.getByRole("button",{name:"View Room Map"}));
  expect(within(dialog).getByRole("img",{name:/destination building is not recorded/})).toBeTruthy();
  expect(within(dialog).queryByText(/walking directions/i)).toBeNull();
  expect(within(dialog).getByText("Step-free access")).toBeTruthy();
});
