import type {
  DemoBooking,
  InventoryHold,
  Property,
  RoomAllocation,
  RoomCombination,
  RoomCombinationLabel,
  RoomInventory,
} from '@/types';
import { checkAvailability, computeDateAvailability, makeInventoryKey } from './availabilityService';
import { calculatePriceQuote } from './pricingService';
import { getNightsList, formatIsoDate } from '@/utils/date';

const MAX_COMBINATIONS_EXAMINED = 120;
const MAX_RESULTS = 5;

export interface FindRoomCombinationsInput {
  property: Property;
  checkIn: string;
  checkOut: string;
  adults: number;
  children: number;
  childAges?: number[];
  requestedRooms?: number;
  inventoryMap: Record<string, RoomInventory>;
  holds: InventoryHold[];
  bookings: DemoBooking[];
  nowMs?: number;
}

/**
 * Bounded combinatorial search recommending up to 5 valid, available multi-room allocations
 * within the same property. Never recommends unavailable combinations.
 */
export function findRoomCombinations(input: FindRoomCombinationsInput): RoomCombination[] {
  const {
    property,
    checkIn,
    checkOut,
    adults,
    children,
    childAges = [],
    requestedRooms = 1,
    inventoryMap,
    holds,
    bookings,
    nowMs = Date.now(),
  } = input;

  const nightsList = getNightsList(checkIn, checkOut);
  if (nightsList.length === 0) return [];

  // Precompute max available count per room type across the whole date range
  const roomCaps = property.roomTypes.map((room) => {
    const inv = inventoryMap[makeInventoryKey(property.id, room.id)];
    let minAvail = room.inventoryCount;
    for (const d of nightsList) {
      const iso = formatIsoDate(d);
      const day = computeDateAvailability(inv, room, iso, holds, bookings, undefined, nowMs);
      minAvail = Math.min(minAvail, day.availableCount);
    }
    return { room, maxAvail: Math.max(0, minAvail) };
  }).filter((x) => x.maxAvail > 0);

  if (roomCaps.length === 0) return [];

  const totalGuests = adults + children;
  const maxRoomsAllowed = Math.min(6, Math.max(requestedRooms + 2, Math.ceil(totalGuests / 2) + 1));
  const candidates: Array<{ allocations: RoomAllocation[]; totalRooms: number; cap: number; area: number }> = [];
  let examined = 0;

  function dfs(idx: number, current: RoomAllocation[], roomsUsed: number, adultsCap: number, childrenCap: number, totalCap: number, area: number) {
    if (examined >= MAX_COMBINATIONS_EXAMINED) return;
    if (roomsUsed >= requestedRooms && adultsCap >= adults && childrenCap >= children && totalCap >= totalGuests) {
      if (roomsUsed > 0) {
        candidates.push({
          allocations: current.map((a) => ({ ...a })),
          totalRooms: roomsUsed,
          cap: totalCap,
          area,
        });
        examined++;
      }
      // Do not keep piling unnecessary extra rooms past a valid match unless requestedRooms requires it
      return;
    }
    if (idx >= roomCaps.length || roomsUsed >= maxRoomsAllowed) return;

    const { room, maxAvail } = roomCaps[idx];
    const policy = room.occupancyPolicy;
    const rAdults = policy?.maxAdults ?? room.maxGuests;
    const rChildren = policy?.maxChildren ?? room.maxGuests;
    const rTotal = policy?.maxTotalGuests ?? room.maxGuests;

    const maxTry = Math.min(maxAvail, maxRoomsAllowed - roomsUsed);
    for (let qty = 0; qty <= maxTry; qty++) {
      if (qty > 0) {
        current.push({ roomId: room.id, quantity: qty, roomName: room.name });
      }
      dfs(
        idx + 1,
        current,
        roomsUsed + qty,
        adultsCap + rAdults * qty,
        childrenCap + rChildren * qty,
        totalCap + rTotal * qty,
        area + room.floorAreaSqm * qty
      );
      if (qty > 0) current.pop();
    }
  }

  dfs(0, [], 0, 0, 0, 0, 0);

  // Deduplicate & verify availability + quote strictly through authoritative engines
  const seen = new Set<string>();
  const evaluated: RoomCombination[] = [];

  for (const cand of candidates) {
    const key = cand.allocations.map((a) => `${a.roomId}:${a.quantity}`).sort().join('|');
    if (seen.has(key)) continue;
    seen.add(key);

    const avail = checkAvailability(
      { propertyId: property.id, checkIn, checkOut, adults, children, childAges, allocations: cand.allocations },
      [property],
      inventoryMap,
      holds,
      bookings,
      nowMs
    );
    if (!avail.available) continue;

    const quote = calculatePriceQuote({
      property,
      allocations: cand.allocations,
      checkIn,
      checkOut,
      adults,
      children,
      childAges,
      inventoryMap,
      nowMs,
    });
    if (!quote.valid) continue;

    evaluated.push({
      id: key,
      allocations: cand.allocations,
      totalRooms: cand.totalRooms,
      totalGuestsCapacity: cand.cap,
      totalAreaSqm: cand.area,
      available: true,
      labels: [],
      quote,
    });
  }

  if (evaluated.length === 0) return [];

  // Sort by total payable ascending and pick top diverse up to 5
  const byPrice = [...evaluated].sort((a, b) => a.quote.totalPayableVnd - b.quote.totalPayableVnd);
  const byRooms = [...evaluated].sort((a, b) => a.totalRooms - b.totalRooms || a.quote.totalPayableVnd - b.quote.totalPayableVnd);
  const bySpace = [...evaluated].sort((a, b) => b.totalAreaSqm - a.totalAreaSqm);

  const pickedMap = new Map<string, RoomCombination>();
  const addPick = (combo: RoomCombination | undefined, label: RoomCombinationLabel) => {
    if (!combo) return;
    if (!pickedMap.has(combo.id) && pickedMap.size < MAX_RESULTS) {
      pickedMap.set(combo.id, { ...combo, labels: [label] });
    } else if (pickedMap.has(combo.id)) {
      const existing = pickedMap.get(combo.id)!;
      if (!existing.labels.includes(label)) existing.labels.push(label);
    }
  };

  addPick(byPrice[0], 'lowest_price');
  addPick(byRooms[0], 'fewest_rooms');
  addPick(bySpace[0], 'most_spacious');

  if (children > 0) {
    const familyChoice = bySpace.find((c) => c.allocations.some((a) => a.roomId.includes('room-3'))) ?? bySpace[0];
    addPick(familyChoice, 'recommended_family');
  }

  const bestValue = byPrice.find((c) => c.totalAreaSqm / c.quote.totalPayableVnd >= byPrice[0].totalAreaSqm / byPrice[0].quote.totalPayableVnd) ?? byPrice[0];
  addPick(bestValue, 'best_value');

  for (const extra of byPrice) {
    if (pickedMap.size >= MAX_RESULTS) break;
    if (!pickedMap.has(extra.id)) pickedMap.set(extra.id, { ...extra, labels: [] });
  }

  return Array.from(pickedMap.values()).sort((a, b) => a.quote.totalPayableVnd - b.quote.totalPayableVnd);
}
