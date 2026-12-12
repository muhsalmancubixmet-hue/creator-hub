import { polishQuickCue, getSmartReplies } from "./chat-smart-reply-engine";

export interface ChatHistoryMessage {
  sender: string;
  body: string;
  isMe?: boolean;
}

/**
 * Local deterministic fallback reply builder used only when the backend AI proxy is unreachable.
 * Never invokes external AI providers directly from the browser.
 */
export function generateLocalChatReply(params: {
  brandName: string;
  campaignName?: string;
  lastBrandMessage: string;
  creatorCue?: string;
}): string {
  if (params.creatorCue?.trim()) {
    return polishQuickCue(params.creatorCue, params.brandName, params.lastBrandMessage);
  }
  const fallbackOptions = getSmartReplies(
    params.lastBrandMessage,
    params.brandName,
    params.campaignName,
  );
  return fallbackOptions[0]?.text || `Hi ${params.brandName} Team! Thank you for following up.`;
}
