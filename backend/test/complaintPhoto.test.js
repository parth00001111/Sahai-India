import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { verifyComplaintPhoto } from "../src/services/complaintPhoto.js";

const location = { lat: 28.6, lng: 77.2 };
const gps = { GPSLatitudeRef: "N", GPSLatitude: "28/1 36/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "77/1 12/1 0/1" };
function fixture(format, tags) {
  const image = sharp({ create: { width: 4, height: 4, channels: 3, background: "white" } });
  return (tags ? image.withExif({ IFD3: tags }) : image).toFormat(format).toBuffer();
}
for (const format of ["jpeg", "png"]) {
  test(`valid geotagged ${format} produces a private metadata-stripped preview`, async () => {
    const proof = await verifyComplaintPhoto({ buffer: await fixture(format, gps) }, location);
    assert.equal(proof.latitude, location.lat);
    assert.equal(proof.longitude, location.lng);
    const metadata = await sharp(proof.jpeg).metadata();
    assert.equal(metadata.format, "jpeg");
    assert.equal(metadata.exif, undefined);
  });
}
test("missing, untagged, corrupt and location-mismatched photos are rejected", async () => {
  await assert.rejects(verifyComplaintPhoto(null, location), /Attach/);
  await assert.rejects(verifyComplaintPhoto({ buffer: Buffer.from("example") }, location), /readable/);
  await assert.rejects(verifyComplaintPhoto({ buffer: await fixture("jpeg") }, location), /GPS tag/);
  await assert.rejects(verifyComplaintPhoto({ buffer: await fixture("jpeg", gps) }, { lat: 28.61, lng: 77.2 }), /500 metres/);
  await assert.rejects(verifyComplaintPhoto({ buffer: await fixture("jpeg", { ...gps, GPSLatitudeRef: "X" }) }, location), /GPS tag/);
});
