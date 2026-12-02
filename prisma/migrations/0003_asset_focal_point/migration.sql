-- AlterTable
ALTER TABLE "MediaAsset" ADD COLUMN     "focalX" INTEGER NOT NULL DEFAULT 50,
ADD COLUMN     "focalY" INTEGER NOT NULL DEFAULT 50;


-- A focal point is a percentage; anything else would silently misframe a photo.
ALTER TABLE "MediaAsset"
  ADD CONSTRAINT "focal_point_within_image"
  CHECK ("focalX" BETWEEN 0 AND 100 AND "focalY" BETWEEN 0 AND 100);
