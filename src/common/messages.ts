// src/common/messages.ts

export interface VideoContext {
  platform: string;
  title: string;
  transcript?: string;
  showName?: string;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  timestampSeconds?: number;
  totalDurationSeconds?: number;
  episodeSummary?: string;
  contextLevel: 'transcript' | 'episode_timestamp' | 'episode' | 'show';
}

export interface AskQuestionMessage {
  type: 'ASK_QUESTION';
  question: string;
  context: VideoContext;
}

export interface StreamChunkMessage {
  type: 'STREAM_CHUNK';
  text: string;
  done: boolean;
}

export interface StreamErrorMessage {
  type: 'STREAM_ERROR';
  error: string;
}

export interface ClearConversationMessage {
  type: 'CLEAR_CONVERSATION';
}

export type ContentToBackgroundMessage = AskQuestionMessage | ClearConversationMessage;
export type BackgroundToContentMessage = StreamChunkMessage | StreamErrorMessage;
