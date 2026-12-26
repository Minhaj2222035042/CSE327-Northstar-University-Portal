import { expect, test } from "vitest";
import { resolveRoom, getVerifiedRoomPlan } from "../src/services/roomMap.js";

test("room code identifies the building and labels an inferred floor",()=>{
  expect(resolveRoom({room:"SAC-302"})).toMatchObject({building:"SAC",floor:"3",floorEvidence:"Estimated from room code"});
  expect(resolveRoom({room:"NAC1002"})).toMatchObject({building:"NAC",floor:""});
  expect(resolveRoom({room:"NAC1011"})).toMatchObject({building:"NAC",floor:"Ground",floorEvidence:"NSU published"});
});
test("saved building and floor override the code",()=>{
  expect(resolveRoom({room:"NAC401",classroom:{building:"North Academic Building",floor:"Level 3"}})).toMatchObject({building:"NAC",floor:"3",floorEvidence:"Portal-verified"});
  expect(resolveRoom({room:"X101",classroom:{building:"Fixture Hall",floor:"2"}})).toMatchObject({building:"",buildingName:"Fixture Hall",floor:"2"});
});
test("only use authorized plan and valid room marker",()=>{
  const s={room:"NAC-305"}, loc=resolveRoom(s);
  expect(getVerifiedRoomPlan(s,loc)).toBeNull();
  const plans={"NAC:3":{verified:true,image:"/campus-maps/test.png",source:"Fixture",rooms:{NAC305:{x:25,y:70}}}};
  expect(getVerifiedRoomPlan(s,loc,plans)).toMatchObject({x:25,y:70});
  plans["NAC:3"].rooms.NAC305.x=200;
  expect(getVerifiedRoomPlan(s,loc,plans)).toBeNull();
});
