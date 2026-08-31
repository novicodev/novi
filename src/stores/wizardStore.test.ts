import { beforeEach, describe, expect, it } from "vitest";
import { useWizardStore } from "@/stores/wizardStore";
import { dropSupersededFields, filterFormDefinition, pickVisibleAnswers, visibleFieldIds } from "@/lib/onboarding/filter";
import { getEventFormDefinition } from "@/lib/onboarding/registry";

/**
 * wizard draft store (WU-2, task 2.2 — public R3/R4).
 *
 * Node-env, no DOM: Zustand actions are plain functions, so getState/setState
 * drive the store without rendering (same pattern as editorStore.test.ts).
 *
 * Invariants under test (ADR-0008 / public-event-onboarding):
 *  - Back navigation never loses data: section answers persist in the store
 *    across steps AND across re-entry (setSectionAnswers MERGES, never clears).
 *  - Hidden fields never enter the tree: the wizard commits only visible
 *    answers (pickVisibleAnswers over the superseded+filtered definition), so
 *    a field hidden by definition or capabilities is absent from `answers`.
 */

const PRISTINE = {
  eventType: null,
  customer: { name: "", email: "", phone: "" },
  packageId: null,
  templateId: null,
  answers: {},
  route: null,
  visitedNodeIds: [],
  discardedFieldIds: [],
};

beforeEach(() => {
  useWizardStore.setState({ ...PRISTINE });
});

describe("wizardStore — draft data persistence", () => {
  it("stores the selected event type (type screen drives the definition)", () => {
    useWizardStore.getState().setEventType("boda");
    expect(useWizardStore.getState().eventType).toBe("boda");
  });

  it("merges customer fields without clobbering siblings (early email capture)", () => {
    useWizardStore.getState().setCustomer({ name: "Ana Pérez", email: "ana@example.com" });
    useWizardStore.getState().setCustomer({ phone: "+54 9 11 5555-0101" });
    expect(useWizardStore.getState().customer).toEqual({
      name: "Ana Pérez",
      email: "ana@example.com",
      phone: "+54 9 11 5555-0101",
    });
  });

  it("keeps section answers when navigating back then forward (no data loss)", () => {
    // "Tu evento" answered first…
    useWizardStore.getState().setSectionAnswers({ date: "2030-06-15", coupleNames: "Ana y Luis" });
    // …then "Información"…
    useWizardStore.getState().setSectionAnswers({ message: "Hola familia" });
    // …visitor goes BACK to "Tu evento" and forward again — nothing was cleared.
    expect(useWizardStore.getState().answers).toEqual({
      date: "2030-06-15",
      coupleNames: "Ana y Luis",
      message: "Hola familia",
    });
  });

  it("re-entering a section merges its updated values while sibling sections stay", () => {
    useWizardStore.getState().setSectionAnswers({ message: "V1" });
    useWizardStore.getState().setSectionAnswers({ welcome: "Bienvenidos" });
    // Back to "Información": message edited.
    useWizardStore.getState().setSectionAnswers({ message: "V2" });
    expect(useWizardStore.getState().answers).toEqual({
      message: "V2",
      welcome: "Bienvenidos",
    });
  });

  it("a package change clears the template (junction-limited selection)", () => {
    useWizardStore.getState().setPackage("pkg-basico");
    useWizardStore.getState().setTemplate("tpl-1");
    useWizardStore.getState().setPackage("pkg-premium");
    expect(useWizardStore.getState().packageId).toBe("pkg-premium");
    expect(useWizardStore.getState().templateId).toBeNull();
  });

  it("reset clears every draft field for a fresh session", () => {
    useWizardStore.getState().setEventType("xv");
    useWizardStore.getState().setCustomer({ name: "Valentina" });
    useWizardStore.getState().setPackage("pkg-1");
    useWizardStore.getState().setSectionAnswers({ date: "2030-06-15" });
    useWizardStore.getState().reset();
    expect(useWizardStore.getState()).toMatchObject(PRISTINE);
  });
});

describe("wizardStore — hidden fields never enter the tree", () => {
  it("commits only visible answers for the selected type + capabilities", () => {
    const visible = visibleFieldIds(
      filterFormDefinition(dropSupersededFields(getEventFormDefinition("boda")), ["rsvp"]),
    );
    // The section screen submits the raw form values; only visible ids land.
    const committed = pickVisibleAnswers(
      {
        celebrant: "Ana y Luis", // superseded for boda
        coupleNames: "Ana y Luis",
        hosts: "Familia", // no `hosts` capability
        date: "2030-06-15",
        rsvp: true,
      },
      visible,
    );
    useWizardStore.getState().setSectionAnswers(committed);
    const { answers } = useWizardStore.getState();
    expect(answers).not.toHaveProperty("celebrant");
    expect(answers).not.toHaveProperty("hosts");
    expect(answers).toEqual({ coupleNames: "Ana y Luis", date: "2030-06-15", rsvp: true });
  });
});

describe("wizardStore — resolved navigation metadata", () => {
  it("records visited nodes and clears abandoned answers without trusting a path", () => {
    useWizardStore.getState().setSectionAnswers({ kind: "party", partySize: "40", message: "Hola" });
    useWizardStore.getState().setRoute({ path: ["start", "party", "review"], current: "start", next: "party", previous: null, reachableFieldIds: ["kind", "partySize"], terminal: false });
    expect(useWizardStore.getState().visitedNodeIds).toEqual(["start"]);
    expect(useWizardStore.getState().answers).toEqual({ kind: "party", partySize: "40" });
    expect(useWizardStore.getState().discardedFieldIds).toEqual(["message"]);
  });

  it("restores a compatible draft while ignoring route claims", () => {
    useWizardStore.getState().restore({
      eventType: "boda", customer: { name: "Ana", email: "", phone: "" }, packageId: null,
      templateId: null, answers: { date: "2030-06-15" }, activePath: ["forged"], visitedNodeIds: ["start"],
    });
    expect(useWizardStore.getState()).toMatchObject({ eventType: "boda", answers: { date: "2030-06-15" }, visitedNodeIds: ["start"] });
    expect(useWizardStore.getState().route).toBeNull();
  });
});
