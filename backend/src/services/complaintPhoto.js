import sharp from "sharp";
import exifr from "exifr";
import multer from "multer";

const receive = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 20, fieldSize: 16384 },
}).single("proof");

export function receiveComplaintPhoto(req, res, next) {
  if (req.user.userType !== "citizen") return res.status(403).json({ message: "Citizen access is required." });
  receive(req, res, error => {
    if (!error) return next();
    return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
      message: error.code === "LIMIT_FILE_SIZE" ? "Choose a photo of 10 MB or less." : "Attach one JPEG or PNG proof photo.",
    });
  });
}

function distanceMetres(a, b, lat, lng) {
  const rad = Math.PI / 180;
  const h = Math.sin((lat - a) * rad / 2) ** 2 +
    Math.cos(a * rad) * Math.cos(lat * rad) * Math.sin((lng - b) * rad / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export async function verifyComplaintPhoto(file, location) {
  if (!file?.buffer?.length) throw new Error("Attach an original photo with embedded GPS location.");
  const image = sharp(file.buffer, { limitInputPixels: 64_000_000, failOn: "warning" });
  const metadata = await image.metadata().catch(() => null);
  if (!metadata || !["jpeg", "png"].includes(metadata.format) || (metadata.pages ?? 1) !== 1) {
    throw new Error("Choose a readable JPEG or PNG photo of up to 64 megapixels.");
  }
  const gps = metadata.exif && await exifr.parse(file.buffer, { xmp: false, tiff: false, exif: false, gps: true, translateValues: false }).catch(() => null);
  const validDms = (dms, max) => Array.isArray(dms) && dms.length === 3 &&
    dms.every(Number.isFinite) && dms[0] >= 0 && dms[0] <= max &&
    dms[1] >= 0 && dms[1] < 60 && dms[2] >= 0 && dms[2] < 60;
  if (!gps || !validDms(gps.GPSLatitude, 90) || !validDms(gps.GPSLongitude, 180) || !["N", "S"].includes(gps.GPSLatitudeRef) || !["E", "W"].includes(gps.GPSLongitudeRef) ||
      !Number.isFinite(gps.latitude) || Math.abs(gps.latitude) > 90 ||
      !Number.isFinite(gps.longitude) || Math.abs(gps.longitude) > 180) {
    throw new Error("The photo has no valid GPS tag. Choose the original camera photo with location enabled.");
  }
  if (distanceMetres(gps.latitude, gps.longitude, location.lat, location.lng) > 500) {
    throw new Error("The photo was geotagged more than 500 metres from the complaint pin. Check the map point or choose the correct photo.");
  }
  // Decode the pixels and persist a bounded preview. Sharp strips original metadata by default.
  const jpeg = await image.rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 82 }).toBuffer().catch(() => { throw new Error("The photo could not be decoded. Choose a complete camera image."); });
  return { latitude: gps.latitude, longitude: gps.longitude, jpeg };
}
