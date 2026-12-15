/**
 * Rechnen auf einer Kugel mit Radius 1. Ein Ort ist ein Vektor {x, y, z} der Länge 1,
 * eine Laufrichtung ein Vektor der Länge 1, der die Kugel an diesem Ort berührt.
 * Strecken sind Winkel in Radiant: Welt-Einheiten geteilt durch den Planetenradius.
 */

export function dot(a, b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

/** Winkel zwischen zwei Orten. Rundungsfehler dürfen acos nicht verlassen. */
export function angleBetween(a, b) {
  return Math.acos(Math.min(1, Math.max(-1, dot(a, b))));
}

/** Gleichmässig verteilter zufälliger Ort */
export function randomPoint(random) {
  const y = random() * 2 - 1;
  const longitude = random() * Math.PI * 2;
  const ring = Math.sqrt(1 - y * y);
  return { x: ring * Math.cos(longitude), y, z: ring * Math.sin(longitude) };
}

export function randomDirection(point, random) {
  return directionTo(point, randomPoint(random));
}

/** Richtung, in die man an einem Ort loslaufen muss, um auf kürzestem Weg ans Ziel zu kommen */
export function directionTo(from, to) {
  const along = dot(from, to);
  const direction = {
    x: to.x - from.x * along,
    y: to.y - from.y * along,
    z: to.z - from.z * along,
  };
  if (Math.hypot(direction.x, direction.y, direction.z) < 1e-9) {
    // Gleicher Ort oder genaue Gegenseite: irgendeine Richtung ist richtig
    const helper = Math.abs(from.y) < 0.9 ? { x: 0, y: 1, z: 0 } : { x: 1, y: 0, z: 0 };
    return directionTo(from, helper);
  }
  return normalize(direction);
}

/** Ort nach einem Stück geradeaus */
export function pointAhead(point, direction, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return normalize({
    x: point.x * cos + direction.x * sin,
    y: point.y * cos + direction.y * sin,
    z: point.z * cos + direction.z * sin,
  });
}

/** Passt eine Richtung an einen neuen Ort an, damit sie dort wieder die Kugel berührt. */
export function alignDirection(direction, point) {
  return directionTo(point, {
    x: point.x + direction.x,
    y: point.y + direction.y,
    z: point.z + direction.z,
  });
}

/** Dreht eine Richtung um den Winkel angle */
export function turn(direction, point, angle) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return {
    x: direction.x * cos + (point.y * direction.z - point.z * direction.y) * sin,
    y: direction.y * cos + (point.z * direction.x - point.x * direction.z) * sin,
    z: direction.z * cos + (point.x * direction.y - point.y * direction.x) * sin,
  };
}

function normalize({ x, y, z }) {
  const length = Math.hypot(x, y, z);
  return { x: x / length, y: y / length, z: z / length };
}
