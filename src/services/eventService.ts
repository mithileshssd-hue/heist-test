import { canonicalOperations, crew, events, type CanonicalOperationSpec } from "../data/heist";
import type { CrewMember, EventItem, EventType } from "../types/heist";

export function filterEvents(filter: "All" | EventType, search: string): EventItem[] {
  const normalized = search.trim().toLowerCase();
  return events.filter((event) => {
    const matchesType = filter === "All" || event.type === filter;
    const matchesSearch =
      !normalized ||
      event.name.toLowerCase().includes(normalized) ||
      event.owner.toLowerCase().includes(normalized) ||
      event.tag.toLowerCase().includes(normalized);
    return matchesType && matchesSearch;
  });
}

export function filterOperations(
  filter: "All" | EventType,
  search: string,
): CanonicalOperationSpec[] {
  const normalized = search.trim().toLowerCase();
  return canonicalOperations.filter((op) => {
    const matchesType = filter === "All" || op.type === filter;
    const matchesSearch =
      !normalized ||
      op.eventTitle.toLowerCase().includes(normalized) ||
      op.performerName.toLowerCase().includes(normalized) ||
      op.discipline.toLowerCase().includes(normalized) ||
      op.tag.toLowerCase().includes(normalized);
    return matchesType && matchesSearch;
  });
}

export function getOperationById(slugOrName?: string | null): CanonicalOperationSpec | undefined {
  if (!slugOrName) return undefined;
  const normalized = slugOrName.trim().toLowerCase();
  return canonicalOperations.find(
    (op) => op.id === normalized || op.eventTitle.toLowerCase() === normalized,
  );
}

export function getAdjacentOperations(
  slugOrName?: string | null,
): { prev: CanonicalOperationSpec; next: CanonicalOperationSpec } | null {
  const current = getOperationById(slugOrName);
  if (!current) return null;
  const idx = canonicalOperations.findIndex((op) => op.id === current.id);
  if (idx === -1) return null;
  const prev =
    canonicalOperations[(idx - 1 + canonicalOperations.length) % canonicalOperations.length];
  const next = canonicalOperations[(idx + 1) % canonicalOperations.length];
  return { prev, next };
}

export function getCrewChapters(focus?: string): CrewMember[] {
  if (!focus) return crew;
  const normalized = focus.toLowerCase();
  return crew.filter(
    (member) => member.id === normalized || member.name.toLowerCase() === normalized,
  );
}

export function getEventByName(name: string): EventItem | undefined {
  const normalized = name.trim().toLowerCase();
  return events.find((event) => event.name.toLowerCase() === normalized);
}

export function getAllOperations(): CanonicalOperationSpec[] {
  return canonicalOperations;
}

export function resolveCanonicalEventTitle(slugOrName?: string | null): string | null {
  const matched = getOperationById(slugOrName);
  return matched ? matched.eventTitle : null;
}

export function getAllEvents(): EventItem[] {
  return events;
}
