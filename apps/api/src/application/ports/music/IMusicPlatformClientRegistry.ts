import { ServiceProvider } from "@harmonia/shared";
import { IMusicPlatformClient } from "./IMusicPlatformClient";

export interface IMusicPlatformClientRegistry {
  getClient(provider: ServiceProvider): IMusicPlatformClient;
  registerClient(provider: ServiceProvider, client: IMusicPlatformClient): void;
}
