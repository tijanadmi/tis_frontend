import test from "node:test";
import assert from "node:assert/strict";
import { createNavigationCoordinator, portalClick } from "./pgiNavigationCoordinator.js";

test("A09 A10 first router callbacks survive replacement and a stale decision", () => {
  const coordinator = createNavigationCoordinator();
  const calls = [];
  function block(destination) {
    coordinator.observe({ blockers: new Map([["key", {
      state: "blocked", proceed: () => calls.push(destination), reset: () => calls.push("reset"),
    }]]) });
  }
  block("back");
  const first = coordinator.current();
  block("forward");
  coordinator.request("logout", () => calls.push("logout"));
  coordinator.cancel(first);
  block("second");
  coordinator.complete(first);
  coordinator.complete(coordinator.current());
  coordinator.complete(coordinator.current());
  assert.deepEqual(calls, ["reset", "second"]);
});

test("A12 preserve modified, auxiliary and targeted portal clicks", () => {
  const event = { currentTarget: {}, button: 0 };
  assert.ok(portalClick(event));
  for (const changes of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 },
    { button: 2 }, { currentTarget: { target: "_blank" } }, { defaultPrevented: true }]) {
    assert.equal(portalClick({ ...event, ...changes }), false);
  }
});

test("K04 rejected attempts are never queued after local change or stay", () => {
  const c = createNavigationCoordinator();
  const calls = [];
  for (const field of ["month", "year", "tipd"]) {
    c.requestLocal({ field });
    const first = c.current();
    for (const kind of ["logout", "portal", "router"]) c.request(kind, () => calls.push(kind));
    c.observe({ blockers: new Map([["key", { state: "blocked", reset: () => calls.push("reset") }]]) });
    assert.equal(c.current(), first);
    c.cancel(first);
    assert.equal(c.current(), null);
  }
  c.request("logout", () => calls.push("logout"));
  c.requestLocal({ field: "year" });
  c.complete(c.current());
  assert.deepEqual(calls, ["reset", "reset", "reset", "logout"]);
});
