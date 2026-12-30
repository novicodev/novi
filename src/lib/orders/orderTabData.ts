import { ORDER_TAB_LOADS, type OrderLoad, type OrderTab } from "./orderTabs";

/**
 * Loaders are injected so the page can pass the real server actions and tests
 * can prove which reads each tab performs (#375).
 */
export type OrderTabLoaders<
  TActivation = unknown, TOnboarding = unknown, TClientInformation = unknown, TAssets = unknown,
  TCorrection = unknown, TOrganizer = unknown, TAgreedTotal = unknown, TPaymentSummary = unknown, TPaymentHistory = unknown,
  TGuests = unknown, TWompi = unknown,
> = {
  activation: (projectId: string) => Promise<TActivation>;
  onboarding: (projectId: string) => Promise<TOnboarding>;
  clientInformation: (projectId: string) => Promise<TClientInformation>;
  assets: (projectId: string) => Promise<TAssets>;
  /** Skipped when the project has no event to correct. */
  correction: (projectId: string) => Promise<TCorrection>;
  organizer: (projectId: string) => Promise<TOrganizer>;
  agreedTotal: (projectId: string) => Promise<TAgreedTotal>;
  paymentSummary: (projectId: string) => Promise<TPaymentSummary>;
  paymentHistory: (projectId: string) => Promise<TPaymentHistory>;
  /** Payment link and attempts, for Pagos. Null while Wompi is off. */
  wompi: (projectId: string) => Promise<TWompi>;
  /** Guest list of the project's event, for the Invitados tab (#376). */
  guests: (eventId: string) => Promise<TGuests>;
};

type Loaded<L> = { [K in keyof L]?: L[K] extends (...args: never[]) => Promise<infer R> ? R : never };

export async function loadOrderTabData<L extends OrderTabLoaders>(
  tab: OrderTab,
  { projectId, eventId }: { projectId: string; eventId: string | null },
  loaders: L,
): Promise<Loaded<L>> {
  const loads = ORDER_TAB_LOADS[tab];
  const entries = await Promise.all(
    loads.map(async (load: OrderLoad) => {
      if (load === "guests") return [load, eventId ? await loaders.guests(eventId) : null] as const;
      if (load === "correction" && !eventId) return [load, null] as const;
      return [load, await loaders[load](projectId)] as const;
    }),
  );
  return Object.fromEntries(entries) as Loaded<L>;
}
