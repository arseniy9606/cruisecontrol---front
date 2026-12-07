import { publicFile } from "../deployment";
import { fuelConsumptionFixtures } from "./mockData";

export const FUEL_CONSUMPTIONS_MOCK = fuelConsumptionFixtures.map((car) => ({
  ...car,
  image_url: car.image_url && publicFile(car.image_url),
  video_url: car.video_url && publicFile(car.video_url),
}));
