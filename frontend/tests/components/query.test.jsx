// @vitest-environment jsdom
import {act,renderHook,waitFor} from "@testing-library/react";
import {afterEach,expect,test,vi} from "vitest";
import {usePortalQuery} from "../../src/hooks/usePortalQuery";

afterEach(()=>vi.unstubAllGlobals());

test("a changed scope cancels the old read and ignores a late response",async()=>{
  const pending=[];
  vi.stubGlobal("fetch",vi.fn((url,{signal})=>new Promise(resolve=>{
    pending.push({signal,finish:name=>resolve(Response.json({success:true,name}))});
  })));
  const {result,rerender,unmount}=renderHook(path=>usePortalQuery(path),{initialProps:"/first"});
  await waitFor(()=>expect(pending.length).toBe(1));
  rerender("/second");
  await waitFor(()=>expect(pending.length).toBe(2));
  expect(pending[0].signal.aborted).toBe(true);
  await act(async()=>pending[1].finish("second"));
  await act(async()=>pending[0].finish("first"));
  expect(result.current.data.name).toBe("second");
  rerender(null);
  expect(result.current.data).toBeNull();
  unmount();
});
