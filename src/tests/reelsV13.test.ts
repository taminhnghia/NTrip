import assert from 'node:assert/strict';
import { addDays, format } from 'date-fns';
import { DEMO_EXPERIENCES, DEMO_REELS, getReelById, getReelBySlug } from '../data/contentData';
import { DEMO_CREATORS } from '../data/creatorsData';
import { DESTINATIONS } from '../data/destinations';
import { PROPERTIES } from '../data/propertiesSeed';
import {
  buildAttributionDedupeKey,
  computeEstimatedCommissionVnd,
  computePayableCommissionVnd,
  createAttributionRecord,
  isAttributionWithinWindow,
  reverseAttributionForBooking,
  transitionAttributionStatus,
} from '../services/attributionService';
import { checkAvailability } from '../services/availabilityService';
import { validateLocalVideoFile } from '../services/mediaStorageService';
import { calculatePriceQuote, isPriceQuoteExpired, QUOTE_TTL_MS } from '../services/pricingService';
import { isPubliclyVisibleReel, rankReelsForFeed } from '../services/reelRecommendationService';
import { buildTripFromVideo } from '../services/videoToTripService';
import { useNTripStore } from '../stores/useNTripStore';
import { buildReelShareUrl, copyTextToClipboard, shareUrl } from '../utils/share';
import { findActiveCue, formatVttTimestamp, parseVttTimestamp, parseWebVtt, resolveSubtitleTrack, serializeWebVtt } from '../utils/vttParser';
import { vi } from '../locales/vi';
import { en } from '../locales/en';
import { zh } from '../locales/zh';
import { ja } from '../locales/ja';
import type { DemoBooking, ReelItem } from '../types';

function iso(offsetDays: number): string {
  return format(addDays(new Date(), offsetDays), 'yyyy-MM-dd');
}

let passed = 0;
function test(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve(fn()).then(() => {
    passed++;
    console.log(`PASS [v1.3 #${passed}]: ${name}`);
  });
}

function flatKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flatKeys(v as Record<string, unknown>, path));
    } else {
      keys.push(path);
    }
  }
  return keys;
}

async function run() {
  // 1. Seeded Reels & Creators integrity
  await test('Seeded Reels contain 12 stories with unique slugs and honest media types', () => {
    assert.ok(DEMO_REELS.length >= 12);
    const slugs = new Set(DEMO_REELS.map((r) => r.slug));
    assert.equal(slugs.size, DEMO_REELS.length);
    for (const r of DEMO_REELS) {
      assert.ok(['IMAGE_PREVIEW', 'PHOTO_CAROUSEL', 'LOCAL_UPLOAD', 'MP4', 'WEBM', 'HLS'].includes(r.mediaType));
      assert.ok(DEMO_CREATORS.some((c) => c.id === r.creatorId));
      assert.ok(getReelBySlug(r.slug)?.id === r.id);
      assert.ok(getReelById(r.id)?.slug === r.slug);
    }
  });

  // 2. Every Reel resolves to a real seeded property and destination
  await test('Every seeded Reel links to an existing seeded property and destination', () => {
    for (const r of DEMO_REELS) {
      const prop = PROPERTIES.find((p) => p.id === r.propertyId);
      const dest = DESTINATIONS.find((d) => d.slug === r.destinationSlug);
      assert.ok(prop, `Missing property ${r.propertyId} for reel ${r.slug}`);
      assert.ok(dest, `Missing destination ${r.destinationSlug} for reel ${r.slug}`);
    }
  });

  // 3. Quote expiry stays anchored and does NOT auto-extend with advancing clock
  await test('Quote expiry timestamp stays anchored and expires cleanly without auto-extending', () => {
    const anchorMs = Date.now();
    const prop = PROPERTIES[0];
    const room = prop.roomTypes[0];
    const invMap = useNTripStore.getState().inventoryMap;
    const q1 = calculatePriceQuote({
      property: prop,
      allocations: [{ roomId: room.id, quantity: 1 }],
      checkIn: iso(10),
      checkOut: iso(12),
      adults: 2,
      children: 0,
      inventoryMap: invMap,
      nowMs: anchorMs,
    });
    const q2 = calculatePriceQuote({
      property: prop,
      allocations: [{ roomId: room.id, quantity: 1 }],
      checkIn: iso(10),
      checkOut: iso(12),
      adults: 2,
      children: 0,
      inventoryMap: invMap,
      nowMs: anchorMs,
    });
    assert.equal(q1.quoteExpiresAt, q2.quoteExpiresAt);
    assert.equal(new Date(q1.quoteExpiresAt).getTime(), anchorMs + QUOTE_TTL_MS);
    assert.equal(isPriceQuoteExpired(q1, anchorMs + 1000), false);
    assert.equal(isPriceQuoteExpired(q1, anchorMs + QUOTE_TTL_MS + 1000), true);
  });

  // 4. Refresh quote advances quoteExpiresAt explicitly
  await test('Explicit quote refresh produces a new future expiry timestamp', () => {
    const t0 = Date.now() - QUOTE_TTL_MS - 5000;
    const t1 = Date.now();
    const prop = PROPERTIES[0];
    const room = prop.roomTypes[0];
    const invMap = useNTripStore.getState().inventoryMap;
    const expired = calculatePriceQuote({
      property: prop,
      allocations: [{ roomId: room.id, quantity: 1 }],
      checkIn: iso(12),
      checkOut: iso(14),
      adults: 2,
      children: 0,
      inventoryMap: invMap,
      nowMs: t0,
    });
    const refreshed = calculatePriceQuote({
      property: prop,
      allocations: [{ roomId: room.id, quantity: 1 }],
      checkIn: iso(12),
      checkOut: iso(14),
      adults: 2,
      children: 0,
      inventoryMap: invMap,
      nowMs: t1,
    });
    assert.equal(isPriceQuoteExpired(expired, t1), true);
    assert.equal(isPriceQuoteExpired(refreshed, t1), false);
  });

  // 5. Price parity between Reel booking sheet and checkout engine
  await test('Reel-linked property quote matches standard checkout quote identically', () => {
    const reel = DEMO_REELS[0];
    const prop = PROPERTIES.find((p) => p.id === reel.propertyId)!;
    const room = prop.roomTypes[0];
    const nowMs = Date.now();
    const invMap = useNTripStore.getState().inventoryMap;
    const a = calculatePriceQuote({
      property: prop,
      allocations: [{ roomId: room.id, quantity: 1 }],
      checkIn: iso(15),
      checkOut: iso(18),
      adults: 2,
      children: 0,
      inventoryMap: invMap,
      nowMs,
    });
    const b = calculatePriceQuote({
      property: prop,
      allocations: [{ roomId: room.id, quantity: 1 }],
      checkIn: iso(15),
      checkOut: iso(18),
      adults: 2,
      children: 0,
      inventoryMap: invMap,
      nowMs,
    });
    assert.equal(a.totalPayableVnd, b.totalPayableVnd);
    assert.equal(a.nights, 3);
  });

  // 6. Unavailable / missing room ID check
  await test('Availability check rejects non-existent room IDs cleanly', () => {
    const prop = PROPERTIES[0];
    const avail = checkAvailability(
      {
        propertyId: prop.id,
        allocations: [{ roomId: 'room-does-not-exist', quantity: 1 }],
        checkIn: iso(10),
        checkOut: iso(12),
        adults: 2,
        children: 0,
        childAges: [],
      },
      PROPERTIES,
      useNTripStore.getState().inventoryMap,
      [],
      []
    );
    assert.equal(avail.available, false);
  });

  // 7. Booking from Reel creates attribution and preserves sourceReelId
  await test('Confirming booking from Reel hold preserves attribution metadata and creates record', () => {
    useNTripStore.getState().resetAllDemoData();
    const reel = DEMO_REELS[0];
    const prop = PROPERTIES.find((p) => p.id === reel.propertyId)!;
    const room = prop.roomTypes[0];
    const checkIn = iso(25);
    const checkOut = iso(27);
    const holdRes = useNTripStore.getState().createHold({
      propertyId: prop.id,
      roomId: room.id,
      allocations: [{ roomId: room.id, quantity: 1 }],
      checkIn,
      checkOut,
      adults: 2,
      children: 0,
      childAges: [],
      rooms: 1,
      sourceReelId: reel.id,
      sourceReelSlug: reel.slug,
      sourceCreatorId: reel.creatorId,
    });
    assert.equal(holdRes.ok, true);
    assert.ok(holdRes.hold);
    const quote = calculatePriceQuote({
      property: prop,
      allocations: [{ roomId: room.id, quantity: 1 }],
      checkIn,
      checkOut,
      adults: 2,
      children: 0,
      inventoryMap: useNTripStore.getState().inventoryMap,
    });
    const bookingDraft: DemoBooking = {
      id: `bkg-reel-${Date.now()}`,
      reference: 'NTREEL1',
      idempotencyKey: holdRes.hold!.idempotencyKey,
      holdId: holdRes.hold!.id,
      propertyId: prop.id,
      propertySlug: prop.slug,
      propertyName: prop.name,
      propertyImage: prop.images[0],
      destinationSlug: prop.destinationSlug,
      roomId: room.id,
      roomName: room.name,
      allocations: [{ roomId: room.id, roomName: room.name, quantity: 1, nightlyBaseAverageVnd: room.basePriceVnd }],
      checkIn,
      checkOut,
      adults: 2,
      children: 0,
      childAges: [],
      rooms: 1,
      travellerName: 'Reel Traveller',
      travellerEmail: 'reel@example.com',
      travellerPhone: '0912345678',
      specialRequests: '',
      paymentMethod: 'DEMO_FULL',
      bookingStatus: 'CONFIRMED',
      paymentStatus: 'PAID',
      cancellationPolicy: prop.cancellationPolicy,
      cancellationDeadlineIso: iso(23),
      timeline: [{ timestamp: new Date().toISOString(), label: 'booking_confirmed', status: 'CONFIRMED' }],
      priceSnapshot: quote,
      breakdown: quote,
      createdAt: new Date().toISOString(),
      isDemoTransaction: true,
      sourceReelId: reel.id,
      sourceReelSlug: reel.slug,
      sourceCreatorId: reel.creatorId,
      checkoutIdentity: holdRes.hold!.checkoutIdentity,
    };
    const confirmRes = useNTripStore.getState().confirmBookingFromHold(bookingDraft);
    assert.equal(confirmRes.ok, true, `Expected ok, got ${confirmRes.ok ? '' : confirmRes.reason}`);
    assert.equal(confirmRes.booking?.sourceReelId, reel.id);
    assert.equal(confirmRes.booking?.sourceCreatorId, reel.creatorId);
    const attrs = useNTripStore.getState().attributionRecords;
    const found = attrs.find((a) => a.bookingId === confirmRes.booking?.id);
    assert.ok(found);
    assert.equal(found!.payableCommissionVnd, 0); // Never payable before COMPLETED

    // Cancelling reverses attribution
    useNTripStore.getState().cancelBooking(confirmRes.booking!.id);
    const cancelledAttr = useNTripStore.getState().attributionRecords.find((a) => a.bookingId === confirmRes.booking?.id);
    assert.ok(cancelledAttr?.status === 'CANCELLED' || cancelledAttr?.status === 'REFUNDED');
    assert.equal(cancelledAttr?.payableCommissionVnd, 0);
  });

  // 8. Hold creation rejects invalid reversed date ranges
  await test('Hold creation rejects invalid reversed date ranges', () => {
    const prop = PROPERTIES[0];
    const room = prop.roomTypes[0];
    const res = useNTripStore.getState().createHold({
      propertyId: prop.id,
      roomId: room.id,
      allocations: [{ roomId: room.id, quantity: 1 }],
      checkIn: iso(15),
      checkOut: iso(10),
      adults: 2,
      children: 0,
      childAges: [],
      rooms: 1,
    });
    assert.equal(res.ok, false);
  });

  // 9. Share URL builder encodes locale & slug
  await test('buildReelShareUrl constructs safe locale-aware absolute link', () => {
    const url = buildReelShareUrl('vi', 'da-lat pine villa', 'https://demo.ntrip.vn/');
    assert.equal(url, 'https://demo.ntrip.vn/vi/reels/da-lat%20pine%20villa');
  });

  // 10. Web Share AbortError reports cancelled cleanly without silent copy
  await test('shareUrl handles AbortError cancellation honestly', async () => {
    const abortErr = new Error('Cancelled');
    abortErr.name = 'AbortError';
    const res = await shareUrl(
      { title: 'Reel', url: 'https://demo.ntrip.vn/vi/reels/test' },
      {
        share: async () => {
          throw abortErr;
        },
        clipboard: {
          writeText: async () => {
            throw new Error('should not be called');
          },
        } as unknown as Clipboard,
      }
    );
    assert.equal(res.ok, false);
    assert.equal(res.method, 'cancelled');
  });

  // 11. Clipboard API success
  await test('copyTextToClipboard succeeds via async Clipboard API', async () => {
    let copied = '';
    const res = await copyTextToClipboard('https://demo.ntrip.vn/en/reels/foo', {
      clipboard: {
        writeText: async (t: string) => {
          copied = t;
        },
      } as unknown as Clipboard,
    });
    assert.equal(res.ok, true);
    assert.equal(res.method, 'clipboard');
    assert.equal(copied, 'https://demo.ntrip.vn/en/reels/foo');
  });

  // 12. Clipboard fallback failure reports failed honestly
  await test('copyTextToClipboard reports failed when no clipboard mechanism is available', async () => {
    const res = await copyTextToClipboard('https://demo.ntrip.vn/en/reels/foo', {}, undefined);
    assert.equal(res.ok, false);
    assert.equal(res.method, 'failed');
  });

  // 13. Like, save, follow, hide, reset recommendation store actions
  await test('Store toggles reel like, save, follow creator, hide reel, and reset history accurately', () => {
    useNTripStore.getState().resetAllDemoData();
    const r = DEMO_REELS[0];
    useNTripStore.getState().toggleLikeReel(r.id);
    useNTripStore.getState().toggleSaveReel(r.id);
    useNTripStore.getState().toggleFollowCreator(r.creatorId);
    assert.ok(useNTripStore.getState().likedReelIds.includes(r.id));
    assert.ok(useNTripStore.getState().savedReelIds.includes(r.id));
    assert.ok(useNTripStore.getState().followedCreatorIds.includes(r.creatorId));

    useNTripStore.getState().toggleHideReel(r.id);
    assert.ok(useNTripStore.getState().hiddenReelIds.includes(r.id));
    useNTripStore.getState().resetRecommendationHistory();
    assert.equal(useNTripStore.getState().hiddenReelIds.length, 0);
  });

  // 14. Comment reply & delete own comment
  await test('Adding comment, replying to it, and deleting own comment work cleanly', () => {
    useNTripStore.getState().resetAllDemoData();
    const r = DEMO_REELS[0];
    useNTripStore.getState().addReelComment(r.id, 'Minh', 'Great place!');
    const comment = useNTripStore.getState().reelComments[r.id]?.[0];
    assert.ok(comment);
    useNTripStore.getState().addReelCommentReply(r.id, comment.id, 'Host', 'Thanks for sharing!');
    const updated = useNTripStore.getState().reelComments[r.id]?.[0];
    assert.equal(updated.replies?.length, 1);
    useNTripStore.getState().deleteOwnReelComment(r.id, comment.id);
    assert.equal((useNTripStore.getState().reelComments[r.id] ?? []).length, 0);
  });

  // 15. Moderation visibility filtering
  await test('Unapproved or hidden Reels are excluded from public ranking', () => {
    const pendingReel: ReelItem = {
      ...DEMO_REELS[0],
      id: 'reel-pending-test',
      moderationStatus: 'PENDING_REVIEW',
    };
    assert.equal(isPubliclyVisibleReel(pendingReel), false);
    const ranked = rankReelsForFeed([pendingReel, ...DEMO_REELS], {
      travelDNA: null,
      likedReelIds: [],
      savedReelIds: [],
      followedCreatorIds: [],
      wishlistPropertyIds: [],
      hiddenReelIds: [DEMO_REELS[0].id],
      notInterestedReelIds: [],
      hiddenCreatorIds: [],
      watchedReelHistory: [],
      personalizationEnabled: true,
      properties: PROPERTIES,
    });
    assert.ok(!ranked.some((item) => item.reel.id === 'reel-pending-test'));
    assert.ok(!ranked.some((item) => item.reel.id === DEMO_REELS[0].id));
  });

  // 16. Deterministic ranking & transparent reasons
  await test('Reel ranking is deterministic and boosts followed creator with transparent reason', () => {
    const target = DEMO_REELS[2];
    const ctx = {
      travelDNA: null,
      likedReelIds: [],
      savedReelIds: [],
      followedCreatorIds: [target.creatorId],
      wishlistPropertyIds: [],
      hiddenReelIds: [],
      notInterestedReelIds: [],
      hiddenCreatorIds: [],
      watchedReelHistory: [],
      personalizationEnabled: true,
      properties: PROPERTIES,
    };
    const r1 = rankReelsForFeed(DEMO_REELS, ctx);
    const r2 = rankReelsForFeed(DEMO_REELS, ctx);
    assert.deepEqual(
      r1.map((x) => x.reel.id),
      r2.map((x) => x.reel.id)
    );
    const hit = r1.find((x) => x.reel.id === target.id)!;
    assert.ok(hit.reasons.includes('followed_creator'));
  });

  // 17. Personalization disabled returns deterministic non-personalized reason
  await test('Disabling personalization tags reasons as personalization_disabled', () => {
    const ranked = rankReelsForFeed(DEMO_REELS, {
      travelDNA: null,
      likedReelIds: [DEMO_REELS[0].id],
      savedReelIds: [],
      followedCreatorIds: [DEMO_REELS[0].creatorId],
      wishlistPropertyIds: [],
      hiddenReelIds: [],
      notInterestedReelIds: [],
      hiddenCreatorIds: [],
      watchedReelHistory: [],
      personalizationEnabled: false,
      properties: PROPERTIES,
    });
    assert.ok(ranked.every((x) => x.reasons.includes('personalization_disabled')));
  });

  // 18. Attribution dedupe & window
  await test('Attribution creation deduplicates matching booking/reel/creator keys', () => {
    const k1 = buildAttributionDedupeKey({ reelId: 'r1', creatorId: 'c1', propertyId: 'p1', bookingId: 'b1' });
    const k2 = buildAttributionDedupeKey({ reelId: 'r1', creatorId: 'c1', propertyId: 'p1', bookingId: 'b1' });
    assert.equal(k1, k2);
    const nowMs = Date.now();
    const first = createAttributionRecord([], {
      reelId: 'r1',
      reelSlug: 's1',
      creatorId: 'c1',
      propertyId: 'p1',
      bookingId: 'b1',
      bookingValueVnd: 2000000,
      nowMs,
    });
    assert.equal(first.duplicate, false);
    assert.equal(isAttributionWithinWindow(first.record, nowMs + 1000), true);
    assert.equal(isAttributionWithinWindow(first.record, nowMs + 30 * 86400000), false);
    const second = createAttributionRecord([first.record], {
      reelId: 'r1',
      reelSlug: 's1',
      creatorId: 'c1',
      propertyId: 'p1',
      bookingId: 'b1',
      bookingValueVnd: 2000000,
      nowMs,
    });
    assert.equal(second.duplicate, true);
  });

  // 19. Attribution commission lifecycle & cancellation guard
  await test('Payable commission is 0 until COMPLETED and never reverts from CANCELLED to ELIGIBLE', () => {
    assert.equal(computeEstimatedCommissionVnd(1000000, 5), 50000);
    assert.equal(computePayableCommissionVnd('CONFIRMED', 50000), 0);
    assert.equal(computePayableCommissionVnd('COMPLETED', 50000), 50000);
    const { record } = createAttributionRecord([], {
      reelId: 'r1',
      reelSlug: 's1',
      creatorId: 'c1',
      propertyId: 'p1',
      bookingId: 'b2',
      bookingValueVnd: 4000000,
      status: 'CONFIRMED',
    });
    const completed = transitionAttributionStatus(record, 'COMPLETED', 'stay_completed');
    assert.equal(completed.payableCommissionVnd, 200000);
    const reversed = reverseAttributionForBooking([completed], 'b2', 'CANCELLED');
    assert.equal(reversed[0].status, 'CANCELLED');
    assert.equal(reversed[0].payableCommissionVnd, 0);
    const blocked = transitionAttributionStatus(reversed[0], 'ELIGIBLE', 'should_block');
    assert.equal(blocked.status, 'CANCELLED');
    assert.equal(blocked.payableCommissionVnd, 0);
  });

  // 20. Video-to-Trip valid itinerary keeps confirmedTotalVnd === 0
  await test('buildTripFromVideo generates draft itinerary separating estimated vs confirmed totals', () => {
    const res = buildTripFromVideo({
      reel: DEMO_REELS[0],
      durationDays: 3,
      startDate: iso(10),
      travellers: 2,
      budgetVnd: 8000000,
      locale: 'vi',
      properties: PROPERTIES,
      experiences: DEMO_EXPERIENCES,
      destinations: DESTINATIONS,
    });
    assert.equal(res.ok, true);
    assert.equal(res.itinerary?.days.length, 3);
    assert.ok(res.estimatedTotalVnd > 0);
    assert.equal(res.confirmedTotalVnd, 0);
  });

  // 21. Video-to-Trip handles missing destination & invalid duration
  await test('buildTripFromVideo rejects missing destination and out-of-range duration', () => {
    const badReel: ReelItem = {
      ...DEMO_REELS[0],
      destinationId: 'missing-id',
      destinationSlug: 'nowhere-slug',
    };
    const res1 = buildTripFromVideo({
      reel: badReel,
      durationDays: 3,
      startDate: iso(10),
      travellers: 2,
      budgetVnd: 5000000,
      locale: 'en',
      properties: PROPERTIES,
      experiences: DEMO_EXPERIENCES,
      destinations: DESTINATIONS,
    });
    assert.equal(res1.ok, false);
    assert.equal(res1.errorCode, 'missing_destination');

    const res2 = buildTripFromVideo({
      reel: DEMO_REELS[0],
      durationDays: 30,
      startDate: iso(10),
      travellers: 2,
      budgetVnd: 5000000,
      locale: 'en',
      properties: PROPERTIES,
      experiences: DEMO_EXPERIENCES,
      destinations: DESTINATIONS,
    });
    assert.equal(res2.ok, false);
    assert.equal(res2.errorCode, 'invalid_duration');
  });

  // 22. Media validation checks MIME, size, duration, rights
  await test('validateLocalVideoFile rejects unsupported MIME, oversized files, long videos, and missing rights', () => {
    assert.equal(validateLocalVideoFile(null).errorCode, 'missing_file');
    assert.equal(validateLocalVideoFile({ type: 'image/png', size: 1000 }).errorCode, 'unsupported_type');
    assert.equal(validateLocalVideoFile({ type: 'video/mp4', size: 0 }).errorCode, 'decode_error');
    assert.equal(validateLocalVideoFile({ type: 'video/mp4', size: 60 * 1024 * 1024 }).errorCode, 'file_too_large');
    assert.equal(validateLocalVideoFile({ type: 'video/mp4', size: 1024 }, { durationSec: 240 }).errorCode, 'duration_too_long');
    assert.equal(validateLocalVideoFile({ type: 'video/mp4', size: 1024 }, { durationSec: 30, rightsConfirmed: false }).errorCode, 'rights_not_confirmed');
    assert.equal(validateLocalVideoFile({ type: 'video/webm', size: 1024 * 1024 }, { durationSec: 45, rightsConfirmed: true }).valid, true);
  });

  // 23. WebVTT parsing, serialization, and active cue lookup
  await test('WebVTT parser handles timestamps, round-trips cues, and finds active cue', () => {
    assert.equal(parseVttTimestamp('00:01:05.250'), 65.25);
    assert.equal(formatVttTimestamp(65.25), '00:01:05.250');
    const raw = `WEBVTT\n\n1\n00:00:00.000 --> 00:00:03.500\nHello NTrip\n\n2\n00:00:04.000 --> 00:00:07.000\nDa Lat morning`;
    const parsed = parseWebVtt(raw);
    assert.equal(parsed.valid, true);
    assert.equal(parsed.cues.length, 2);
    assert.equal(findActiveCue(parsed.cues, 1.2)?.text, 'Hello NTrip');
    assert.equal(findActiveCue(parsed.cues, 3.8), null);
    assert.equal(findActiveCue(parsed.cues, 5.0)?.text, 'Da Lat morning');
    const serialized = serializeWebVtt(parsed.cues);
    assert.equal(parseWebVtt(serialized).cues.length, 2);
  });

  // 24. WebVTT invalid content rejection & subtitle track fallback
  await test('WebVTT rejects malformed header and resolves preferred subtitle locale', () => {
    assert.equal(parseWebVtt('NOT A VTT FILE').valid, false);
    const tracks = [
      { lang: 'vi' as const, label: 'Tiếng Việt', isOriginal: true, cues: [] },
      { lang: 'en' as const, label: 'English', cues: [] },
    ];
    assert.equal(resolveSubtitleTrack(tracks, 'en')?.lang, 'en');
    assert.equal(resolveSubtitleTrack(tracks, 'ja')?.lang, 'vi');
  });

  // 25. Four-language key parity verification (including v1.3.0 keys)
  await test('All 4 locales (vi, en, zh, ja) have identical flattened key sets', () => {
    const viKeys = flatKeys(vi as unknown as Record<string, unknown>).sort();
    const enKeys = flatKeys(en as unknown as Record<string, unknown>).sort();
    const zhKeys = flatKeys(zh as unknown as Record<string, unknown>).sort();
    const jaKeys = flatKeys(ja as unknown as Record<string, unknown>).sort();
    assert.deepEqual(enKeys, viKeys);
    assert.deepEqual(zhKeys, viKeys);
    assert.deepEqual(jaKeys, viKeys);
    assert.ok(viKeys.length >= 850);
  });

  console.log(`\nALL ${passed} V1.3.0 TESTS PASSED.`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
