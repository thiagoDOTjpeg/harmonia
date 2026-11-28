import { YouTubePlaylistInfo, YouTubeVideo } from "@/types/google";

export class GooglePlaylistInfoBuilder {
  private props: YouTubePlaylistInfo = {
    id: "yt-playlist-123",
    title: "Rock Classics",
    channelTile: "MyChannel",
    description: "Best rock songs",
    itemCount: 2,
  };

  public withId(id: string): this {
    this.props.id = id;
    return this;
  }

  public withTitle(title: string): this {
    this.props.title = title;
    return this;
  }

  public withChannelTitle(channelTile: string): this {
    this.props.channelTile = channelTile;
    return this;
  }

  public withDescription(description: string): this {
    this.props.description = description;
    return this;
  }

  public withItemCount(itemCount: number): this {
    this.props.itemCount = itemCount;
    return this;
  }

  public build(): YouTubePlaylistInfo {
    return { ...this.props };
  }
}

export class GooglePlaylistItemBuilder {
  private props: YouTubeVideo = {
    videoId: "vid-1",
    title: "Queen - Bohemian Rhapsody",
    channelTitle: "Queen Official",
    videoOwnerChannelTitle: "Queen Official",
  };

  public withVideoId(videoId: string): this {
    this.props.videoId = videoId;
    return this;
  }

  public withTitle(title: string): this {
    this.props.title = title;
    return this;
  }

  public withChannelTitle(channelTitle: string): this {
    this.props.channelTitle = channelTitle;
    return this;
  }

  public withVideoOwnerChannelTitle(videoOwnerChannelTitle: string): this {
    this.props.videoOwnerChannelTitle = videoOwnerChannelTitle;
    return this;
  }

  public build(): YouTubeVideo {
    return { ...this.props };
  }
}
