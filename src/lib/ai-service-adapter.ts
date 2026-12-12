/**
 * AI Service Adapter (Routed Strictly Through Backend Proxy)
 * -----------------------------------------------------------
 * Routes all AI requests through `/api/v1/ai/chat-reply/` and
 * `/api/v1/ai/brand-pitch/` so server credentials stay on the backend
 * and subscription quotas are enforced server-side.
 */

import { apiClient } from "./api-client";
import { creatorApi } from "./creator-api";
import { syncAiQuota } from "./creator-subscription";
import { generateLocalChatReply, type ChatHistoryMessage } from "./gemini-ai";

export interface PolishReplyRequest {
  brandName: string;
  campaignName?: string;
  lastBrandMessage: string;
  chatHistory?: ChatHistoryMessage[];
  creatorCue?: string;
}

export interface PolishReplyResponse {
  text: string;
  provider: "gemini" | "backend-proxy" | "local-heuristic";
  isPro?: boolean;
  remainingCredits?: number | null;
}

export interface BrandPitchResult {
  text: string;
  provider: "gemini" | "backend-proxy" | "server-fallback";
  isPro?: boolean;
  remainingCredits?: number | null;
}

export const aiServiceAdapter = {
  isLiveAiAvailable(): boolean {
    return true;
  },

  async polishChatReply(req: PolishReplyRequest): Promise<PolishReplyResponse> {
    try {
      const res = await apiClient.post<{
        text?: string;
        provider?: string;
        is_pro?: boolean;
        remaining_credits?: number | null;
      }>("/ai/chat-reply/", {
        brand_name: req.brandName,
        campaign_name: req.campaignName || "",
        last_brand_message: req.lastBrandMessage || "",
        creator_cue: req.creatorCue || "",
        chat_history: (req.chatHistory || []).slice(-4),
      });

      syncAiQuota(res.data?.remaining_credits);

      if (res.data?.text) {
        return {
          text: res.data.text,
          provider: res.data.provider === "gemini" ? "gemini" : "backend-proxy",
          ...(res.data.is_pro !== undefined ? { isPro: res.data.is_pro } : {}),
          ...(res.data.remaining_credits !== undefined
            ? { remainingCredits: res.data.remaining_credits }
            : {}),
        };
      }
    } catch (err: any) {
      if (err?.response?.status === 402 || err?.response?.status === 429) {
        throw err;
      }
      // Network/offline fallback only
    }

    return {
      text: generateLocalChatReply({
        brandName: req.brandName,
        ...(req.campaignName ? { campaignName: req.campaignName } : {}),
        lastBrandMessage: req.lastBrandMessage,
        ...(req.creatorCue ? { creatorCue: req.creatorCue } : {}),
      }),
      provider: "local-heuristic",
    };
  },

  async generateBrandPitch(params: {
    brandName: string;
    industry: string;
    creatorNiche: string;
    creatorHandle: string;
    format: "DM" | "EMAIL" | "RATE_CARD";
    tone: "creative" | "roi" | "concise";
  }): Promise<BrandPitchResult> {
    const res = await creatorApi.generateBrandPitch({
      brand_name: params.brandName,
      industry: params.industry,
      creator_niche: params.creatorNiche,
      creator_handle: params.creatorHandle,
      format: params.format,
      tone: params.tone,
    });

    syncAiQuota(res.remaining_credits);

    return {
      text: res.text || "",
      provider:
        res.provider === "gemini"
          ? "gemini"
          : res.provider === "server-fallback"
            ? "server-fallback"
            : "backend-proxy",
      ...(res.is_pro !== undefined ? { isPro: res.is_pro } : {}),
      ...(res.remaining_credits !== undefined ? { remainingCredits: res.remaining_credits } : {}),
    };
  },
};
