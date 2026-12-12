export interface BrandReview {
  id: string;
  creatorName: string;
  creatorNiche: string;
  rating: number;
  date: string;
  comment: string;
  campaignType: string;
}

export interface BrandReputation {
  brandName: string;
  rating: number | null;
  reviewCount: number;
  paymentPunctuality: string;
  firstDraftApprovalRate: number | null;
  escrowFunded: boolean;
  completedCampaigns: number;
  badge: string;
  location: string;
  reviews: BrandReview[];
}

// Runtime in-memory review submissions (clears on page reload)
const IN_MEMORY_BRAND_REPUTATIONS: Record<string, BrandReputation> = {};

/**
 * Returns recorded brand reputation data without fabricating ratings or escrow guarantees.
 */
export function getBrandReputation(brandName: string): BrandReputation {
  const clean = (brandName || "").trim() || "Partner Brand";
  const cached = IN_MEMORY_BRAND_REPUTATIONS[clean];
  if (cached) {
    return cached;
  }

  return {
    brandName: clean,
    rating: null,
    reviewCount: 0,
    paymentPunctuality: "No payout history recorded yet",
    firstDraftApprovalRate: null,
    escrowFunded: false,
    completedCampaigns: 0,
    badge: "New Partner",
    location: "Location not specified",
    reviews: [],
  };
}

export interface NewBrandReviewInput {
  creatorName?: string;
  creatorNiche?: string;
  rating: number;
  comment: string;
  campaignType?: string;
  paymentSpeed?: string;
}

/**
 * Records a creator review in in-memory session state.
 */
export function submitBrandReview(brandName: string, input: NewBrandReviewInput): BrandReputation {
  const clean = (brandName || "").trim() || "Partner Brand";
  const current = getBrandReputation(clean);

  const newReview: BrandReview = {
    id: `rev-user-${Date.now()}`,
    creatorName: input.creatorName?.trim() || "Verified Creator",
    creatorNiche: input.creatorNiche?.trim() || "Content Creator",
    rating: input.rating,
    date: "Just now",
    comment: input.comment.trim(),
    campaignType: input.campaignType || "Sponsored Campaign",
  };

  const updatedReviews = [newReview, ...current.reviews];
  const totalRating = updatedReviews.reduce((sum, r) => sum + r.rating, 0);
  const newAvgRating = Number((totalRating / updatedReviews.length).toFixed(1));

  const updatedRep: BrandReputation = {
    ...current,
    rating: newAvgRating,
    reviewCount: updatedReviews.length,
    completedCampaigns: current.completedCampaigns + 1,
    paymentPunctuality: input.paymentSpeed || current.paymentPunctuality,
    reviews: updatedReviews,
  };

  IN_MEMORY_BRAND_REPUTATIONS[clean] = updatedRep;
  return updatedRep;
}
