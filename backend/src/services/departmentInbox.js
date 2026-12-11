import { Prisma } from "@prisma/client";

const focusCategory = {
  "Healthcare": "healthcare", "Sanitation": "sanitation", "Roads": "roads",
  "Water supply": "water", "Electricity": "electricity", "Food support": "food",
  "Shelter": "shelter", "Disaster relief": "disaster", "Public safety": "safety",
  "General civic issues": "other",
};
const typeCategory = { hospital: "healthcare", foodbank: "food", shelter: "shelter" };
const radiusKm = 25;

function nearbyOrSamePin(location) {
  // Earth-centred angular distance. Clamp round-off before taking acos.
  let nearby = Prisma.sql`FALSE`;
  if (Number.isFinite(location.lat) && Number.isFinite(location.lng)) {
    nearby = Prisma.sql`lat IS NOT NULL AND lng IS NOT NULL AND
      6371 * acos(least(1.0, greatest(-1.0,
        sin(radians(lat)) * sin(radians(${location.lat}::float8)) +
        cos(radians(lat)) * cos(radians(${location.lat}::float8)) *
        cos(radians(lng - ${location.lng}::float8))
      ))) <= ${radiusKm}`;
  }
  return Prisma.sql`(pincode = ${location.pincode} OR (${nearby}))`;
}


function inboxFilter(org) {
  const categories = [...new Set([typeCategory[org.type], ...org.focusAreas.map(area => focusCategory[area])].filter(Boolean))];
  if (!categories.length) return Prisma.sql`FALSE`;
  return Prisma.sql`category IN (${Prisma.join(categories)}) AND ${nearbyOrSamePin(org)}`;
}

export function routedToOrg(orgId, org) {
  return Prisma.sql`("targetOrgId" = ${orgId} OR ("targetOrgId" IS NULL AND ${inboxFilter(org)}))`;
}

export function inboxAccess(orgId, org) {
  return Prisma.sql`("acceptedOrgId" = ${orgId} OR ("acceptedOrgId" IS NULL AND ${routedToOrg(orgId, org)}))`;
}

export function matchingDepartments(db, category, location) {
  const focus = Object.keys(focusCategory).find(key => focusCategory[key] === category);
  const type = Object.keys(typeCategory).find(key => typeCategory[key] === category);
  return db.$queryRaw`SELECT id, name, district, pincode FROM organizations
    WHERE "verificationStatus" = 'verified' AND (${focus} = ANY("focusAreas") OR type::text = ${type ?? null})
      AND ${nearbyOrSamePin(location)}
    ORDER BY (pincode = ${location.pincode}) DESC, name, id`;
}
