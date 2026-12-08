import type { FuelConsumption, FuelConsumptionRange } from "./fuel_consumptions";

const filterKey = "fuel-consumptions-pwa:filter";
const volatilePreferences = new Map<string, string>();
const likeKey = (id: number) => `fuel-consumptions-pwa:like:${id}`;

function readPreference(key: string) {
  try {
    return volatilePreferences.get(key) ?? localStorage.getItem(key);
  } catch {
    return volatilePreferences.get(key);
  }
}

function writePreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    volatilePreferences.delete(key);
  } catch {
    volatilePreferences.set(key, value);
  }
}

function isFuelBound(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value === "") return true;
  const bound = Number(value);
  return value.trim() !== "" && bound >= 0 && bound <= 60;
}

export function readPwaFilter(): FuelConsumptionRange | undefined {
  try {
    const range = JSON.parse(readPreference(filterKey) ?? "null");
    if (isFuelBound(range?.minimum) && isFuelBound(range?.maximum) &&
      (range.maximum === "" || Number(range.minimum) <= Number(range.maximum))) {
      return { minimum: range.minimum, maximum: range.maximum };
    }
  } catch {
    return undefined;
  }
}

export function savePwaFilter(range: FuelConsumptionRange) {
  writePreference(filterKey, JSON.stringify(range));
}

export function withPwaLike(car: FuelConsumption): FuelConsumption {
  const liked = readPreference(likeKey(car.id)) === "1";
  return { ...car, liked, likes_count: car.likes_count + Number(liked) };
}

export function savePwaLike(car: FuelConsumption, liked: boolean): FuelConsumption {
  writePreference(likeKey(car.id), liked ? "1" : "0");
  return withPwaLike(car);
}
