import { ILogger } from "@/application/ports/logger/ILogger";
import { InMemoryStateStore } from "@/infrastructure/state/InMemoryStateStore";
import { RedisStateStore } from "@/infrastructure/state/RedisStateStore";
import { OAuthStateBuilder } from "@/tests/builders";
import Redis from "ioredis";

describe("State Store Infrastructure", () => {
  describe("InMemoryStateStore", () => {
    it("should set, get, and delete state", async () => {
      const store = new InMemoryStateStore();
      const state = new OAuthStateBuilder().asLogin().build();

      await store.set("key-1", state, 300);
      const retrieved = await store.get("key-1");
      expect(retrieved).toEqual(state);

      await store.delete("key-1");
      const afterDelete = await store.get("key-1");
      expect(afterDelete).toBeUndefined();
    });
  });

  describe("RedisStateStore", () => {
    let mockRedis: jest.Mocked<Redis>;
    let mockLogger: jest.Mocked<ILogger>;
    let store: RedisStateStore<{ data: string }>;

    beforeEach(() => {
      jest.clearAllMocks();

      mockRedis = {
        get: jest.fn(),
        setex: jest.fn(),
        del: jest.fn(),
      } as unknown as jest.Mocked<Redis>;

      mockLogger = {
        debug: jest.fn(),
        info: jest.fn(),
        warn: jest.fn(),
        error: jest.fn(),
        fatal: jest.fn(),
        child: jest.fn().mockReturnThis(),
      };

      store = new RedisStateStore("test-prefix", mockLogger, mockRedis);
    });

    it("should get parsed value from redis", async () => {
      mockRedis.get.mockResolvedValue(JSON.stringify({ data: "hello" }));

      const result = await store.get("key-1");

      expect(mockRedis.get).toHaveBeenCalledWith("test-prefix:key-1");
      expect(result).toEqual({ data: "hello" });
    });

    it("should return undefined when redis key does not exist", async () => {
      mockRedis.get.mockResolvedValue(null);

      const result = await store.get("missing-key");

      expect(result).toBeUndefined();
    });

    it("should log error and return undefined when redis get fails", async () => {
      mockRedis.get.mockRejectedValue(new Error("Redis connection refused"));

      const result = await store.get("error-key");

      expect(result).toBeUndefined();
      expect(mockLogger.error).toHaveBeenCalled();
    });

    it("should set value with expiration in redis", async () => {
      await store.set("key-1", { data: "saved" }, 600);

      expect(mockRedis.setex).toHaveBeenCalledWith(
        "test-prefix:key-1",
        600,
        JSON.stringify({ data: "saved" }),
      );
    });

    it("should log error and rethrow when redis set fails", async () => {
      const redisError = new Error("Redis out of memory");
      mockRedis.setex.mockRejectedValue(redisError);

      await expect(store.set("key-1", { data: "fail" }, 600)).rejects.toThrow(redisError);
      expect(mockLogger.error).toHaveBeenCalled();
    });

    it("should delete key from redis", async () => {
      await store.delete("key-1");

      expect(mockRedis.del).toHaveBeenCalledWith("test-prefix:key-1");
    });

    it("should log error when redis delete fails", async () => {
      mockRedis.del.mockRejectedValue(new Error("Redis delete error"));

      await store.delete("key-1");

      expect(mockLogger.error).toHaveBeenCalled();
    });
  });
});
