import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFParse } from 'pdf-parse';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function previewPDF() {
  const pdfPath = path.join(__dirname, '../lib/annual-budget-2025.26-final-full-document.pdf');
  
  try {
    const dataBuffer = fs.readFileSync(pdfPath);
    const pdfParser = new PDFParse();
    const data = await pdfParser.parseBuffer(dataBuffer);
    
    console.log(`Total pages: ${data.numpages}\n`);
    console.log('=== Full Text Preview ===\n');
    console.log(data.text.substring(0, 3000));
    console.log('\n... [truncated]\n');
    
    // Save full text to a file for analysis
    fs.writeFileSync('pdf-full-text.txt', data.text);
    console.log('Full text saved to pdf-full-text.txt');
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

previewPDF();
