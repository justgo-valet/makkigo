import { REGISTER_RADIUS_METERS } from "@/libs/merchant/contracts/merchants";

const EARTH_RADIUS_METERS = 6_371_000;

interface Point {
  latitude: number;
  longitude: number;
}

const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

const distanceMeters = (from: Point, to: Point) => {
  const dLatitude = toRadians(to.latitude - from.latitude);
  const dLongitude = toRadians(to.longitude - from.longitude);
  const haversine =
    Math.sin(dLatitude / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) * Math.cos(toRadians(to.latitude)) * Math.sin(dLongitude / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(haversine));
};

const isWithinRegisterRadius = (distance: number, accuracy: number) =>
  distance - Math.min(accuracy, REGISTER_RADIUS_METERS) <= REGISTER_RADIUS_METERS;

export { distanceMeters, isWithinRegisterRadius };
