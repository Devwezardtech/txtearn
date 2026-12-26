// =====================
// POST /api/revenue/finalize - Finalize revenue for a batch of impressions
// This should be called by admin after provider verification
// =====================
export const finalizeRevenue = async (req, res, next) => {
  try {
    const { impressionIds, providerAdjustments = {} } = req.body;

    // Find impressions to finalize
    const impressions = await AdImpression.find({
      _id: { $in: impressionIds },
      providerStatus: "valid",
    }).lean();

    // Apply any provider adjustments (deductions, reversals, etc.)
    const adjustments = [];
    let totalAdjustment = 0;

    impressionIds.forEach((id) => {
      const imp = impressions.find((i) => i._id.toString() === id);
      if (imp && imp.revenue > 0) {
        const adjustment = providerAdjustments[id] || 0;
        totalAdjustment += adjustment;

        adjustments.push({
          impressionId: id,
          originalRevenue: imp.revenue,
          adjustment,
          adjustedRevenue: imp.revenue + adjustment,
        });
      }
    });

    // Create transactions for creator allocations
    const creatorTransactions = [];
    const platformTransactions = [];

    adjustments.forEach((adj) => {
      if (adj.adjustedRevenue > 0) {
        const creatorShare = (adj.adjustedRevenue * CREATOR_ALLOCATION_PERCENT) / 100;
        const platformShare = (adj.adjustedRevenue * PLATFORM_ALLOCATION_PERCENT) / 100;

        creatorTransactions.push({
          type: "ad_revenue",
          amount: creatorShare,
          description: `Ad revenue share for impression ${adj.impressionId}`,
          metadata: { impressionId: adj.impressionId, gross: adj.originalRevenue, net: adj.adjustedRevenue },
        });

        platformTransactions.push({
          type: "ad_revenue_platform",
          amount: platformShare,
          description: `Platform share of ad revenue for impression ${adj.impressionId}`,
          metadata: { impressionId: adj.impressionId, gross: adj.originalRevenue, net: adj.adjustedRevenue },
        });
      }
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/revenue/status - Revenue summary (authenticated users)
export const getRevenueStatus = async (req, res, next) => {
  try {
    // In a full implementation, this would query transaction ledger data
    // For now, return basic structure
    return res.json({
      success: true,
      revenue: {
        totalAdRevenue: 0,
        creatorAllocation: 0,
        platformAllocation: 0,
      },
      transactions: [],
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/revenue/impressions - Impression breakdown
export const getImpressionBreakdown = async (req, res, next) => {
  try {
    const { providerStatus, currency } = req.query;

    const filter = {};
    if (providerStatus) filter.providerStatus = providerStatus;

    const impressions = await AdImpression.find(filter)
      .lean();

    return res.json({
      success: true,
      impressions,
    });
  } catch (err) {
    next(err);
  }
};