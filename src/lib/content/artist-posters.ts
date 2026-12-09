import type { PublicAsset } from './public-event';

// Supplied by the organiser for the lineup on 2026-12-04, and the green and
// gold "Detty December Special Edition" set on 2026-12-08.
//
// Keyed on the name the page SHOWS, not the name the database row holds —
// see public-event.ts, where a replaced artist must not inherit their
// predecessor's photograph.
export const ARTIST_POSTERS: Record<string, PublicAsset> = {
  "DJ Viper": {
    "key": "LINEUP-POSTER-VIPER",
    "category": "ARTIST_POSTER",
    "status": "APPROVED",
    "requiredSpec": "Organiser-supplied artist event poster.",
    "url": "/media/lineup-viper-2026-12-04.png",
    "width": 1086,
    "height": 1448,
    "altText": "DJ Viper — Afro Beach MTL Africa, 25 December 2026 at Alora Beach, Accra, Ghana. Dial *714*11*90# or visit afrobeachgh.com for tickets.",
    "credit": null,
    "focalX": 50,
    "focalY": 50
  },
  // Stonebwoy took Kweku Smoke's place on the bill on 7 December 2026.
  // There is no Stonebwoy lineup flyer, so this is the teaser built from the
  // rail banner the organisers did supply — see
  // scripts/dev/make-stonebwoy-silhouette.py. Replace it the moment a real
  // flyer arrives; the key and the shape are already what the card expects.
  "Stonebwoy": {
    "key": "LINEUP-POSTER-STONEBWOY",
    "category": "ARTIST_POSTER",
    "status": "APPROVED",
    "requiredSpec": "Organiser-supplied artist event poster. Standing in: a silhouette teaser derived from the supplied rail banner.",
    "url": "/media/lineup-stonebwoy-silhouette-2026-12-07.png",
    "width": 1086,
    "height": 1448,
    "altText": "Stonebwoy, shown in silhouette — Afro Beach MTL Africa, 25 December 2026 at Alora Beach, Accra, Ghana.",
    "credit": null,
    "focalX": 50,
    "focalY": 50
  },
  "DJ Vyrusky": {
    "key": "LINEUP-POSTER-DJ-VYRUSKY",
    "category": "ARTIST_POSTER",
    "status": "APPROVED",
    "requiredSpec": "Organiser-supplied artist event poster.",
    "url": "/media/lineup-dj-vyrusky-2026-12-04.png",
    "width": 1086,
    "height": 1448,
    "altText": "DJ Vyrusky — Afro Beach MTL Africa, 25 December 2026 at Alora Beach, Accra, Ghana. Dial *714*11*90# or visit afrobeachgh.com for tickets.",
    "credit": null,
    "focalX": 50,
    "focalY": 50
  },
  "Ogee The MC": {
    "key": "LINEUP-POSTER-OGEE-THE-MC",
    "category": "ARTIST_POSTER",
    "status": "APPROVED",
    "requiredSpec": "Organiser-supplied artist event poster.",
    "url": "/media/lineup-ogee-the-mc-2026-12-08.jpg",
    "width": 1120,
    "height": 1400,
    "altText": "Hosted by Ogee The MC, from Ghana — Afro Beach MTL Africa, Detty December Special Edition, Friday 25 December 2026 at Alora Beach Resort, Accra, Ghana. Dial *714*11*90# or visit afrobeachgh.com for tickets.",
    "credit": null,
    "focalX": 50,
    "focalY": 50
  },
  "DJ Dimple Nipple": {
    "key": "LINEUP-POSTER-DJ-DIMPLE-NIPPLE",
    "category": "ARTIST_POSTER",
    "status": "APPROVED",
    "requiredSpec": "Organiser-supplied artist event poster.",
    "url": "/media/lineup-dj-dimple-nipple-2026-12-08.jpg",
    "width": 1120,
    "height": 1400,
    "altText": "DJ Dimple Nipple, from Nigeria — Afro Beach MTL Africa, Detty December Special Edition, Friday 25 December 2026 at Alora Beach Resort, Accra, Ghana. Dial *714*11*90# or visit afrobeachgh.com for tickets.",
    "credit": null,
    "focalX": 50,
    "focalY": 50
  },
  "DJ Mohtorious": {
    "key": "LINEUP-POSTER-DJ-MOHTORIOUS",
    "category": "ARTIST_POSTER",
    "status": "APPROVED",
    "requiredSpec": "Organiser-supplied artist event poster.",
    "url": "/media/lineup-dj-mohtorious-2026-12-08.webp",
    "width": 1120,
    "height": 1400,
    "altText": "DJ Mohtorious, Canada and Côte d'Ivoire — Afro Beach MTL Africa, Detty December Special Edition, Friday 25 December 2026 at Alora Beach Resort, Accra, Ghana. Dial *714*11*90# or visit afrobeachgh.com for tickets.",
    "credit": null,
    "focalX": 50,
    "focalY": 50
  },
  "DJ Bella Worldwide": {
    "key": "LINEUP-POSTER-DJ-BELLA-WORLDWIDE",
    "category": "ARTIST_POSTER",
    "status": "APPROVED",
    "requiredSpec": "Organiser-supplied artist event poster.",
    "url": "/media/lineup-dj-bella-worldwide-2026-12-08.jpg",
    "width": 1080,
    "height": 1350,
    "altText": "DJ Bella Worldwide, from South Africa — Afro Beach MTL Africa, Detty December Special Edition, Friday 25 December 2026 at Alora Beach Resort, Accra, Ghana. Dial *714*11*90# or visit afrobeachgh.com for tickets.",
    "credit": null,
    "focalX": 50,
    "focalY": 50
  }
};
