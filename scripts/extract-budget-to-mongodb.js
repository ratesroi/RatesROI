import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import extract from 'pdf-text-extract';
import dbConnect from '../lib/mongodb.js';
import BudgetData from '../lib/models/BudgetData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function extractAndUploadBudget() {
  try {
    // Extract text from PDF
    const pdfPath = path.join(__dirname, '../lib/annual-budget-2025.26-final-full-document.pdf');
    
    const pages = await new Promise((resolve, reject) => {
      extract(pdfPath, (err, pages) => {
        if (err) reject(err);
        else resolve(pages);
      });
    });
    
    const fullText = pages.join('\n');
    console.log(`✓ PDF extracted (${pages.length} pages)`);

    // Connect to MongoDB
    await dbConnect();
    console.log('✓ Connected to MongoDB');

    // Parse budget data from text
    const budgetData = parseBudgetFromText(fullText);

    // Save to MongoDB
    const result = await BudgetData.updateOne(
      { year: '2025/26' },
      budgetData,
      { upsert: true }
    );

    console.log('✓ Budget data saved to MongoDB');
    console.log('Result:', result);

  } catch (error) {
    console.error('Error:', error.message);
  }
}

function parseBudgetFromText(text) {
  // Extract year
  const year = '2025/26';
  
  // Extract total rates (look for patterns like "Total Rates" or "$X million")
  const ratesMatch = text.match(/total.*?rates?.*?[\$£]?\s*(\d+[\d,]*(?:\.\d+)?)\s*(million|m|billion|b)?/i);
  const totalRates = ratesMatch ? parseFloat(ratesMatch[1].replace(/,/g, '')) * (ratesMatch[2]?.toLowerCase().startsWith('b') ? 1000 : 1) : 0;

  // Extract categories - look for sections with budget items
  const categories = [];
  
  // Generic pattern to capture category sections
  const categoryPattern = /([A-Z][A-Za-z\s]+?):?\s*[\$£]?\s*(\d+[\d,]*(?:\.\d+)?)\s*(million|m)?/gi;
  let match;
  
  const seenCategories = new Set();
  
  while ((match = categoryPattern.exec(text)) !== null) {
    const categoryName = match[1].trim();
    const amount = parseFloat(match[2].replace(/,/g, ''));
    
    if (!seenCategories.has(categoryName) && categoryName.length < 100) {
      seenCategories.add(categoryName);
      categories.push({
        id: categoryName.toLowerCase().replace(/\s+/g, '-'),
        name: categoryName,
        totalAmount: amount,
        description: '',
        keyFacts: [],
        items: [],
      });
    }
  }

  return {
    year,
    totalRates,
    sourceLabel: 'Annual Budget 2025/26',
    sourceUrl: '',
    categories: categories.slice(0, 20), // Limit to 20 categories
    updatedAt: new Date(),
  };
}

extractAndUploadBudget();
