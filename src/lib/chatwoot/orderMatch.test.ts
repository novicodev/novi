import { describe, expect, it } from "vitest";
import { matchOrderForPhone, matchOrderForReference, type OrderMatchRows } from "./orderMatch";

const phone = "+573001234567";
const empty: OrderMatchRows = { customers: [], projects: [], orders: [], events: [], requests: [] };

describe("matchOrderForPhone", () => {
  it("returns null when nothing matches the phone", () => {
    expect(matchOrderForPhone(phone, empty)).toBeNull();
    expect(matchOrderForPhone(phone, { ...empty, customers: [{ id: "c1", phone: "311 000 0000" }] })).toBeNull();
  });

  it("matches a customer whose phone is stored in another format and derives the order status", () => {
    const match = matchOrderForPhone(phone, {
      ...empty,
      customers: [{ id: "c1", phone: "300-123-4567" }],
      projects: [{ id: "p1", customer_id: "c1", order_id: "o1", status: "in_progress", created_at: "2026-12-01T00:00:00Z" }],
      orders: [{ id: "o1", status: "deposit_paid" }],
      requests: [{ id: "r1", project_id: "p1", public_ref: "sol-abc", contact_channel: "whatsapp", contact_value: phone, created_at: "2026-11-30T00:00:00Z" }],
    });
    expect(match).toEqual({ kind: "project", projectId: "p1", customerId: "c1", reference: "sol-abc", status: "in_design", label: "En diseño", otherProjectIds: [] });
  });

  it("prefers the newest non-cancelled project and lists the others", () => {
    const match = matchOrderForPhone(phone, {
      ...empty,
      customers: [{ id: "c1", phone }, { id: "c2", phone: "+57 300 123 4567" }],
      projects: [
        { id: "old", customer_id: "c1", order_id: "o1", status: "approved", created_at: "2026-01-01T00:00:00Z" },
        { id: "cancelled", customer_id: "c2", order_id: "o2", status: "draft", created_at: "2026-12-10T00:00:00Z" },
        { id: "current", customer_id: "c2", order_id: "o3", status: "draft", created_at: "2026-12-05T00:00:00Z" },
      ],
      orders: [{ id: "o1", status: "deposit_paid" }, { id: "o2", status: "cancelled" }, { id: "o3", status: "draft" }],
      events: [{ project_id: "old", status: "published" }],
    });
    expect(match).toMatchObject({ kind: "project", projectId: "current", customerId: "c2", reference: null, status: "pending_payment", otherProjectIds: ["cancelled", "old"] });
  });

  it("falls back to cancelled projects when they are all cancelled", () => {
    const match = matchOrderForPhone(phone, {
      ...empty,
      customers: [{ id: "c1", phone }],
      projects: [{ id: "p1", customer_id: "c1", order_id: "o1", status: "draft", created_at: "2026-12-01T00:00:00Z" }],
      orders: [{ id: "o1", status: "cancelled" }],
    });
    expect(match).toMatchObject({ kind: "project", projectId: "p1", status: "cancelled" });
  });

  it("matches an unconverted WhatsApp request when there is no project", () => {
    const match = matchOrderForPhone(phone, {
      ...empty,
      requests: [
        { id: "r-email", project_id: null, public_ref: "sol-email", contact_channel: "email", contact_value: phone, created_at: "2026-12-12T00:00:00Z" },
        { id: "r-old", project_id: null, public_ref: "sol-old", contact_channel: "whatsapp", contact_value: "3001234567", created_at: "2026-12-01T00:00:00Z" },
        { id: "r-new", project_id: null, public_ref: "sol-new", contact_channel: "whatsapp", contact_value: "+57 300 1234567", created_at: "2026-12-11T00:00:00Z" },
        { id: "r-converted", project_id: "p9", public_ref: "sol-conv", contact_channel: "whatsapp", contact_value: phone, created_at: "2026-12-12T00:00:00Z" },
      ],
    });
    expect(match).toEqual({ kind: "request", requestId: "r-new", reference: "sol-new", otherRequestIds: ["r-old"] });
  });
});

describe("matchOrderForReference", () => {
  const request = { id: "r1", project_id: null, public_ref: "sol-123456789abc", contact_channel: "email", contact_value: "ana@novi.test", created_at: "2026-12-12T00:00:00Z" };

  it("finds an open request that has no phone", () => {
    expect(matchOrderForReference("sol-123456789abc", { ...empty, requests: [request] }))
      .toEqual({ kind: "request", requestId: "r1", reference: "sol-123456789abc", otherRequestIds: [] });
  });

  it("finds the order the request became and the customer's other orders", () => {
    const match = matchOrderForReference("sol-123456789abc", {
      ...empty,
      customers: [{ id: "c1", phone: null }],
      projects: [
        { id: "p1", customer_id: "c1", order_id: "o1", status: "in_progress", created_at: "2026-12-01T00:00:00Z" },
        { id: "p2", customer_id: "c1", order_id: null, status: "draft", created_at: "2026-12-20T00:00:00Z" },
        { id: "p3", customer_id: "c9", order_id: null, status: "draft", created_at: "2026-12-21T00:00:00Z" },
      ],
      orders: [{ id: "o1", status: "deposit_paid" }],
      requests: [{ ...request, project_id: "p1" }],
    });
    expect(match).toEqual({ kind: "project", projectId: "p1", customerId: "c1", reference: "sol-123456789abc", status: "in_design", label: "En diseño", otherProjectIds: ["p2"] });
  });

  it("returns null for an unknown reference or an order that could not be read", () => {
    expect(matchOrderForReference("sol-ffffffffffff", { ...empty, requests: [request] })).toBeNull();
    expect(matchOrderForReference("sol-123456789abc", { ...empty, requests: [{ ...request, project_id: "gone" }] })).toBeNull();
  });
});
