import mongoose from 'mongoose';

const ItemSchema = new mongoose.Schema(
  { name: { type: String, required: true }, amount: { type: Number, required: true } },
  { _id: false }
);

const CategorySchema = new mongoose.Schema(
  {
    id:          { type: String, required: true },
    name:        { type: String, required: true },
    totalAmount: { type: Number, required: true },
    description: { type: String, default: '' },
    keyFacts:    { type: [String], default: [] },
    items:       { type: [ItemSchema], default: [] },
  },
  { _id: false }
);

const WeeklyRatesSchema = new mongoose.Schema(
  {
    average: { type: Number, required: true },
    categories: {
      coreInfrastructure: {
        water: { type: Number, required: true },
        wastewater: { type: Number, required: true },
        stormwater: { type: Number, required: true },
        roading: { type: Number, required: true },
        total: { type: Number, required: true },
        percentage: { type: Number, required: true },
      },
      communityLifestyle: {
        recreationPlay: { type: Number, required: true },
        artsHeritage: { type: Number, required: true },
        cityLibrary: { type: Number, required: true },
        communitySupport: { type: Number, required: true },
        total: { type: Number, required: true },
        percentage: { type: Number, required: true },
      },
      economicGovernance: {
        governance: { type: Number, required: true },
        economicDevelopment: { type: Number, required: true },
        housing: { type: Number, required: true },
        total: { type: Number, required: true },
        percentage: { type: Number, required: true },
      },
      smallerCategories: {
        resourceRecovery: { type: Number, required: true },
        activePublicTransport: { type: Number, required: true },
        communitySafety: { type: Number, required: true },
        biodiversity: { type: Number, required: true },
        climate: { type: Number, required: true },
        urbanDesign: { type: Number, required: true },
        surplusOffset: { type: Number, required: true },
      },
    },
  },
  { _id: false }
);

const OperatingRealitySchema = new mongoose.Schema(
  {
    totalRevenue: { type: Number, required: true },
    totalExpenses: { type: Number, required: true },
    netOperatingCost: { type: Number, required: true },
    selfFundedPercentage: { type: Number, required: true },
    gapCoveredByRatesDebt: { type: Number, required: true },
  },
  { _id: false }
);

const OperatingCostSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    amount: { type: Number, required: true },
    category: { type: String, enum: ['biggest', 'midTier', 'smaller'], required: true },
  },
  { _id: false }
);

const RatesRequirementSchema = new mongoose.Schema(
  {
    netOperatingCosts: { type: Number, required: true },
    adjustments: {
      lessDepreciation: { type: Number, required: true },
      lessReserves: { type: Number, required: true },
      addCapitalRenewals: { type: Number, required: true },
      addDebtRepayment: { type: Number, required: true },
    },
    finalRatesRequirement: { type: Number, required: true },
    percentageOfTotalExpenses: { type: Number, required: true },
  },
  { _id: false }
);

const CapitalExpenditureSchema = new mongoose.Schema(
  {
    totalCapex: { type: Number, required: true },
    breakdown: {
      renewals: { amount: { type: Number, required: true }, percentage: { type: Number, required: true } },
      new: { amount: { type: Number, required: true }, percentage: { type: Number, required: true } },
      growth: { amount: { type: Number, required: true }, percentage: { type: Number, required: true } },
    },
  },
  { _id: false }
);

const SectorAllocationSchema = new mongoose.Schema(
  {
    sector: { type: String, required: true },
    renewals: { type: Number, required: true },
    new: { type: Number, required: true },
    growth: { type: Number, required: true },
    total: { type: Number, required: true },
  },
  { _id: false }
);

const CapitalFundingSchema = new mongoose.Schema(
  {
    borrowing: { amount: { type: Number, required: true }, percentage: { type: Number, required: true } },
    rates: { amount: { type: Number, required: true }, percentage: { type: Number, required: true } },
    externalFunding: {
      newGrowth: { type: Number, required: true },
      renewals: { type: Number, required: true },
      developmentContributions: { type: Number, required: true },
      total: { type: Number, required: true },
      percentage: { type: Number, required: true },
    },
  },
  { _id: false }
);

const ActivityFinancialSignalSchema = new mongoose.Schema(
  {
    activity: { type: String, required: true },
    revenue: { type: Number, required: true },
    expenses: { type: Number, required: true },
    netCost: { type: Number, required: true },
    capitalSpend: { type: Number, default: null },
    notes: { type: [String], default: [] },
  },
  { _id: false }
);

const KeyInsightSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    value: { type: String, required: true },
    description: { type: String, default: '' },
  },
  { _id: false }
);

const BudgetDataSchema = new mongoose.Schema({
  year:        { type: String, required: true, unique: true }, // e.g. '2024/25'
  totalRates:  { type: Number, required: true },
  sourceLabel: { type: String, default: '' },
  sourceUrl:   { type: String, default: '' },
  categories:  { type: [CategorySchema], default: [] },
  weeklyRates: { type: WeeklyRatesSchema, default: null },
  operatingReality: { type: OperatingRealitySchema, default: null },
  operatingCosts: { type: [OperatingCostSchema], default: [] },
  ratesRequirement: { type: RatesRequirementSchema, default: null },
  capitalExpenditure: { type: CapitalExpenditureSchema, default: null },
  sectorAllocations: { type: [SectorAllocationSchema], default: [] },
  capitalFunding: { type: CapitalFundingSchema, default: null },
  activitySignals: { type: [ActivityFinancialSignalSchema], default: [] },
  keyInsights: { type: [KeyInsightSchema], default: [] },
  updatedAt:   { type: Date, default: Date.now },
});

export default mongoose.models.BudgetData ||
  mongoose.model('BudgetData', BudgetDataSchema);
