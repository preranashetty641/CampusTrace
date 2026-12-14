
export const ITEM_CATEGORIES = [
  "Electronics",
  "ID Cards & Documents",
  "Keys & Access Cards",
  "Bags & Wallets",
  "Books & Stationery",
  "Clothing & Accessories",
  "Eyewear & Watches",
  "Water Bottles & Gear",
  "Other",
];

export const CAMPUS_LOCATIONS = [
  "Main Library",
  "Student Union",
  "Science & Engineering Hall",
  "Computer Lab Block",
  "Lecture Hall Complex",
  "Cafeteria & Dining Hall",
  "Sports Complex",
  "Main Auditorium",
  "Campus Shuttle Stop",
];

export function formatDate(value) {
  if (!value) return "—";
  const parsed = new Date(
    value.length === 10 ? `${value}T00:00:00` : value
  );
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

export function formatTime(value) {
  if (!value) return "Not specified";
  const parts = String(value).split(":");
  if (parts.length < 2) return value;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return value;
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
}

export function formatDateTime(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

export function getTodayISO() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2);
}

export function findPotentialMatches(targetItem, candidateItems, limit = 3) {
  if (
    !targetItem ||
    !Array.isArray(candidateItems) ||
    candidateItems.length === 0
  ) {
    return [];
  }

  const targetTokens = new Set([
    ...tokenize(targetItem.item_name),
    ...tokenize(targetItem.description),
  ]);

  return candidateItems
    .filter((candidate) => candidate && candidate.recordId != null)
    .map((candidate) => {
      let score = 0;
      const reasons = [];

      if (
        targetItem.category &&
        candidate.category &&
        targetItem.category.toLowerCase() === candidate.category.toLowerCase()
      ) {
        score += 35;
        reasons.push("Same category");
      }

      if (
        targetItem.brand &&
        candidate.brand &&
        targetItem.brand.toLowerCase() === candidate.brand.toLowerCase()
      ) {
        score += 20;
        reasons.push("Same brand");
      }

      if (
        targetItem.colour &&
        candidate.colour &&
        targetItem.colour.toLowerCase() === candidate.colour.toLowerCase()
      ) {
        score += 15;
        reasons.push("Same colour");
      }

      if (targetItem.location && candidate.location) {
        const aLoc = targetItem.location.toLowerCase();
        const bLoc = candidate.location.toLowerCase();

        if (
          aLoc === bLoc ||
          aLoc.includes(bLoc) ||
          bLoc.includes(aLoc)
        ) {
          score += 15;
          reasons.push("Matching location");
        }
      }

      const candidateTokens = tokenize(
        `${candidate.item_name} ${candidate.description}`
      );

      let overlap = 0;

      for (const token of candidateTokens) {
        if (targetTokens.has(token)) overlap += 1;
      }

      if (overlap > 0) {
        score += Math.min(overlap * 8, 25);
        reasons.push(`${overlap} keyword match${overlap > 1 ? "es" : ""}`);
      }

      if (reasons.length === 0) {
        reasons.push("Available report for AI comparison");
      }

      return { item: candidate, score, reasons };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, limit));
}
