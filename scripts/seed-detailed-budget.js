import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables FIRST
const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env.local') });
console.log('MONGODB_URI:', process.env.MONGODB_URI);

import dbConnect from '../lib/mongodb.js';
import BudgetData from '../lib/models/BudgetData.js';

async function seedDetailedBudgetData() {
  try {
    await dbConnect();
    console.log('✓ Connected to MongoDB');

    const detailedBudgetData = {
      year: '2023/24',
      totalRates: 145900000, // $145.9M
      sourceLabel: 'Annual Report 2023/24 - Palmerston North City Council',
      sourceUrl: '',
      categories: [
        {
          id: 'infrastructure',
          name: 'Infrastructure',
          totalAmount: 64445000, // Water 31.1M + Roading 33.3M
          description: 'Water, wastewater, stormwater, roads, and transport infrastructure',
          keyFacts: [
            'Core infrastructure operations and renewals',
            'Water systems, road networks, and transport services'
          ],
          items: [
            { name: 'Water Supply Operations', amount: 13100000 },
            { name: 'Wastewater Treatment & Networks', amount: 12900000 },
            { name: 'Stormwater Planning & Renewal', amount: 5100000 },
            { name: 'Road Maintenance & Renewals', amount: 18200000 },
            { name: 'Intersection & Traffic Safety', amount: 7100000 },
            { name: 'Active & Public Transport', amount: 4341000 },
            { name: 'Footpaths, Cycleways & Signals', amount: 3375000 }
          ]
        },
        {
          id: 'recreation',
          name: 'Recreation & Play',
          totalAmount: 28989000,
          description: 'Parks, sports facilities and community recreation',
          keyFacts: [
            'Supports parks, playgrounds, pools, sports grounds and community events',
            'High spend on both ongoing operations and infrastructure renewal'
          ],
          items: [
            { name: 'Parks & Open Space Maintenance', amount: 13400000 },
            { name: 'Sports Facilities & Halls', amount: 8200000 },
            { name: 'Community Facilities & Programmes', amount: 7370000 } // Playgrounds 4.7M + Programmes 2.7M
          ]
        },
        {
          id: 'arts-heritage',
          name: 'Arts & Heritage',
          totalAmount: 13834000,
          description: 'Cultural facilities and heritage preservation',
          keyFacts: [
            'Funds theatres, galleries, heritage buildings and cultural programmes',
            'Supports both local arts and city identity projects'
          ],
          items: [
            { name: 'Theatre & Event Venues', amount: 6000000 },
            { name: 'Heritage Sites & Preservation', amount: 4000000 },
            { name: 'Arts Programmes & Grants', amount: 3834000 }
          ]
        },
        {
          id: 'libraries',
          name: 'City Library',
          totalAmount: 12728000,
          description: 'Public library services and facilities',
          keyFacts: [
            'Supports books, digital access, learning spaces and outreach services',
            'Invests in both facilities and community literacy programmes'
          ],
          items: [
            { name: 'Library Operations & Collections', amount: 8600000 },
            { name: 'Community Services & Digital Access', amount: 4120000 } // Digital 2.3M + Community 1.8M
          ]
        },
        {
          id: 'resource-recovery',
          name: 'Resource Recovery',
          totalAmount: 12967000,
          description: 'Waste management and recycling services',
          keyFacts: [
            'Supports kerbside waste, recycling and recovery operations',
            'Funds community education and waste minimisation programmes'
          ],
          items: [
            { name: 'Kerbside Waste Collection', amount: 7600000 },
            { name: 'Recycling & Composting Services', amount: 3300000 },
            { name: 'Waste Minimisation & Education', amount: 2067000 }
          ]
        },
        {
          id: 'economic-dev',
          name: 'Economic Development',
          totalAmount: 8518000,
          description: 'Business support and economic growth initiatives',
          keyFacts: [
            'Helps local business, city growth and visitor economy recovery',
            'Funds planning, investment attraction and partnerships'
          ],
          items: [
            { name: 'Business Support, Attraction & Innovation', amount: 5218000 }, // Business 4.5M + Innovation 0.7M
            { name: 'City Growth & Planning', amount: 1800000 },
            { name: 'Tourism & Event Promotion', amount: 1500000 }
          ]
        },
        {
          id: 'governance',
          name: 'Governance',
          totalAmount: 8344000,
          description: 'Council administration and governance',
          keyFacts: [
            'Funds democratic processes, planning guidance and compliance',
            'Supports governance, legislation and community engagement'
          ],
          items: [
            { name: 'Council Administration & Leadership', amount: 5200000 },
            { name: 'Governance Services', amount: 3144000 } // Regulatory 1.6M + Policy 1.5M
          ]
        }
      ],
      weeklyRates: {
        average: 67.92,
        categories: {
          coreInfrastructure: {
            water: 9.37,
            wastewater: 7.63,
            stormwater: 2.53,
            roading: 7.09,
            total: 26.62,
            percentage: 39.2
          },
          communityLifestyle: {
            recreationPlay: 9.73,
            artsHeritage: 4.92,
            cityLibrary: 4.83,
            communitySupport: 3.61,
            total: 23.09,
            percentage: 34.0
          },
          economicGovernance: {
            governance: 3.39,
            economicDevelopment: 3.00,
            housing: 2.97,
            total: 9.36,
            percentage: 13.8
          },
          smallerCategories: {
            resourceRecovery: 4.95,
            activePublicTransport: 1.25,
            communitySafety: 1.24,
            biodiversity: 1.17,
            climate: 0.57,
            urbanDesign: 0.49,
            surplusOffset: -0.82
          }
        }
      },
      operatingReality: {
        totalRevenue: 47251000,
        totalExpenses: 207861000,
        netOperatingCost: 160610000,
        selfFundedPercentage: 22.7,
        gapCoveredByRatesDebt: 160610000
      },
      operatingCosts: [
        // Biggest Cost Centres
        { name: 'Roading', amount: 33345000, category: 'biggest' },
        { name: 'Recreation & Play', amount: 28989000, category: 'biggest' },
        { name: 'Wastewater', amount: 16984000, category: 'biggest' },
        { name: 'Water', amount: 14441000, category: 'biggest' },
        { name: 'Arts & Heritage', amount: 13834000, category: 'biggest' },
        { name: 'City Library', amount: 12728000, category: 'biggest' },
        { name: 'Resource Recovery', amount: 12967000, category: 'biggest' },
        // Mid-Tier Costs
        { name: 'Economic Development', amount: 8518000, category: 'midTier' },
        { name: 'Governance', amount: 8344000, category: 'midTier' },
        { name: 'Stormwater', amount: 7574000, category: 'midTier' },
        { name: 'Housing (net)', amount: 7507000, category: 'midTier' },
        // Smaller Areas
        { name: 'Climate Change', amount: 1301000, category: 'smaller' },
        { name: 'Biodiversity', amount: 2702000, category: 'smaller' },
        { name: 'Active/Public Transport', amount: 4341000, category: 'smaller' }
      ],
      ratesRequirement: {
        netOperatingCosts: 160610000,
        adjustments: {
          lessDepreciation: -49585000,
          lessReserves: -5103000,
          addCapitalRenewals: 30835000,
          addDebtRepayment: 9142000
        },
        finalRatesRequirement: 145900000,
        percentageOfTotalExpenses: 70.2
      },
      capitalExpenditure: {
        totalCapex: 97398000,
        breakdown: {
          renewals: { amount: 34313000, percentage: 35.2 },
          new: { amount: 53146000, percentage: 54.6 },
          growth: { amount: 9940000, percentage: 10.2 }
        }
      },
      sectorAllocations: [
        {
          sector: 'Roading',
          renewals: 9552000,
          new: 9683000,
          growth: 3651000,
          total: 22887000
        },
        {
          sector: 'Water',
          renewals: 5482000,
          new: 5139000,
          growth: 4205000,
          total: 14826000
        },
        {
          sector: 'Wastewater',
          renewals: 5431000,
          new: 9054000,
          growth: 461000,
          total: 14946000
        },
        {
          sector: 'Recreation & Play',
          renewals: 4744000,
          new: 6769000,
          growth: 175000,
          total: 11687000
        },
        {
          sector: 'Resource Recovery',
          renewals: 3316000,
          new: 0,
          growth: 0,
          total: 3316000
        }
      ],
      capitalFunding: {
        borrowing: { amount: 54143000, percentage: 55.6 },
        rates: { amount: 30835000, percentage: 31.7 },
        externalFunding: {
          newGrowth: 4574000,
          renewals: 5635000,
          developmentContributions: 2211000,
          total: 12420000,
          percentage: 10.5
        }
      },
      activitySignals: [
        {
          activity: 'Housing',
          revenue: 13603000,
          expenses: 21110000,
          netCost: 7507000,
          capitalSpend: 408000,
          notes: ['New housing investment effectively paused', 'Capital spend down from $0.919M LTP']
        },
        {
          activity: 'Active Transport',
          revenue: 293000,
          expenses: 4341000,
          netCost: 4048000,
          capitalSpend: 2559000,
          notes: ['~72% cut in capex', 'LTP: $9.231M → Actual: $2.559M']
        },
        {
          activity: 'Roading',
          revenue: 11727000,
          expenses: 33345000,
          netCost: 21617000,
          capitalSpend: 22887000,
          notes: ['One of the largest and fastest-growing burdens', 'Rates requirement: $16.543M']
        },
        {
          activity: 'Recreation',
          revenue: 4228000,
          expenses: 28989000,
          netCost: 24761000,
          capitalSpend: 11687000,
          notes: ['High cost but also major investment area']
        }
      ],
      keyInsights: [
        {
          title: 'Structural Funding Gap',
          value: '$160.6M',
          description: 'Costs: $207.9M, Direct revenue: $47.3M'
        },
        {
          title: 'Debt Dependence',
          value: '55.6%',
          description: 'Borrowing funds over half of all capital spend ($54.1M)'
        },
        {
          title: 'Growth vs Maintenance',
          value: '3.45×',
          description: 'Renewals ($34.31M) are 3.45 times larger than growth ($9.94M)'
        },
        {
          title: 'Transport Funding Collapse',
          value: '-72%',
          description: 'Active transport capex drop: LTP $9.231M → Actual $2.559M'
        }
      ],
      updatedAt: new Date()
    };

    const result = await BudgetData.findOneAndUpdate(
      { year: '2023/24' },
      detailedBudgetData,
      { upsert: true, new: true, runValidators: true }
    );

    console.log('✓ Detailed budget data saved to MongoDB');
    console.log('Result:', result._id);

  } catch (error) {
    console.error('Error:', error.message);
  }
}

seedDetailedBudgetData();