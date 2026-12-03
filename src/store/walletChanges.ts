type Identified = { id: string };

export function diffRecords<T extends Identified>(previous: T[], current: T[]) {
  const remaining = new Map(previous.map((item) => [item.id, item]));
  const upsert = current.filter((item) => {
    const before = remaining.get(item.id);
    remaining.delete(item.id);
    return JSON.stringify(before) !== JSON.stringify(item);
  });
  return { upsert, remove: [...remaining.keys()] };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isIdentifiedList(value: unknown): value is Identified[] {
  return Array.isArray(value) && value.every((item) => isObject(item) && typeof item.id === "string");
}

// Keep differences made since dispatch, while returning unchanged fields to their confirmed values.
export function keepLaterEdits(confirmed: unknown, sent: unknown, current: unknown): unknown {
  if (JSON.stringify(sent) === JSON.stringify(current)) return confirmed;

  if (isIdentifiedList(confirmed) && isIdentifiedList(sent) && isIdentifiedList(current)) {
    const confirmedItems = new Map(confirmed.map((item) => [item.id, item]));
    const sentItems = new Map(sent.map((item) => [item.id, item]));
    const currentItems = new Map(current.map((item) => [item.id, item]));
    const ids = new Set([...currentItems.keys(), ...confirmedItems.keys()]);
    return Array.from(ids).flatMap((id) => {
      const item = keepLaterEdits(confirmedItems.get(id), sentItems.get(id), currentItems.get(id));
      return item === undefined ? [] : [item];
    });
  }

  if (isObject(confirmed) && isObject(sent) && isObject(current)) {
    const keys = new Set([...Object.keys(confirmed), ...Object.keys(current)]);
    const ownValue = (object: Record<string, unknown>, key: string) =>
      Object.hasOwn(object, key) ? object[key] : undefined;
    return Object.fromEntries(Array.from(keys, (key) => [
      key, keepLaterEdits(ownValue(confirmed, key), ownValue(sent, key), ownValue(current, key)),
    ]).filter(([, value]) => value !== undefined));
  }

  return current;
}
