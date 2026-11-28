import { PlaylistTrack } from "@/domain/entities/PlaylistTrack";

export class PlaylistTrackBuilder {
  private props = {
    id: "pt-1",
    playlistId: "pl-1",
    trackId: "t-1",
    status: "pending" as "pending" | "synced" | "failed",
    addedAt: new Date("2026-01-01T00:00:00.000Z"),
    position: 0 as number | null,
  };

  public withId(id: string): this {
    this.props.id = id;
    return this;
  }

  public withPlaylistId(playlistId: string): this {
    this.props.playlistId = playlistId;
    return this;
  }

  public withTrackId(trackId: string): this {
    this.props.trackId = trackId;
    return this;
  }

  public withStatus(status: "pending" | "synced" | "failed"): this {
    this.props.status = status;
    return this;
  }

  public asPending(): this {
    this.props.status = "pending";
    return this;
  }

  public asSynced(): this {
    this.props.status = "synced";
    return this;
  }

  public asFailed(): this {
    this.props.status = "failed";
    return this;
  }

  public withAddedAt(addedAt: Date): this {
    this.props.addedAt = addedAt;
    return this;
  }

  public withPosition(position: number | null): this {
    this.props.position = position;
    return this;
  }

  public build(): PlaylistTrack {
    return new PlaylistTrack(
      this.props.id,
      this.props.playlistId,
      this.props.trackId,
      this.props.status,
      this.props.addedAt,
      this.props.position,
    );
  }
}
