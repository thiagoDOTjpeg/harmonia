import { IMusicPlatformClient } from "@/application/ports/music/IMusicPlatformClient";
import { IMusicPlatformClientRegistry } from "@/application/ports/music/IMusicPlatformClientRegistry";
import { ServiceProvider } from "@harmonia/shared";

export class MusicPlatformClientRegistry implements IMusicPlatformClientRegistry {
  private readonly clients = new Map<ServiceProvider, IMusicPlatformClient>();

  constructor(initialClients?: Partial<Record<ServiceProvider, IMusicPlatformClient>>) {
    if (initialClients) {
      for (const [provider, client] of Object.entries(initialClients)) {
        if (client) {
          this.clients.set(provider as ServiceProvider, client);
        }
      }
    }
  }

  getClient(provider: ServiceProvider): IMusicPlatformClient {
    const client = this.clients.get(provider);
    if (!client) {
      throw new Error(`Music client not registered for provider: ${provider}`);
    }
    return client;
  }

  registerClient(provider: ServiceProvider, client: IMusicPlatformClient): void {
    this.clients.set(provider, client);
  }
}
