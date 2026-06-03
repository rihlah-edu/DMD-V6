import { db } from "@/lib/db";

/**
 * Generate a unique roll number in the format: DDYY + 1 English letter + 2 unique digits
 * 
 * DD = Admission date's day (2 digits)
 * YY = Admission date's year (last 2 digits)
 * Letter = A-Z (cycles sequentially)
 * Digits = 01-99 (unique within same prefix+letter)
 * 
 * Example: 1525A01 = admitted on 15th, year 2025, letter A, number 01
 * Example: 0324B05 = admitted on 3rd, year 2024, letter B, number 05
 * 
 * This gives up to 26 × 99 = 2,574 unique roll numbers per DDYY prefix.
 */
export async function generateRollNumber(madrasaId: string, admissionDate?: Date): Promise<string> {
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  
  // Use provided admissionDate or default to now
  const admDate = admissionDate || new Date();
  const day = String(admDate.getDate()).padStart(2, "0");
  const year = String(admDate.getFullYear()).slice(-2);
  const prefix = `${day}${year}`;

  // Find existing roll numbers with the same prefix for this madrasa
  const students = await db.student.findMany({
    where: {
      madrasaId,
      rollNumber: {
        startsWith: prefix,
      },
    },
    select: { rollNumber: true },
  });

  const existingRollNumbers = new Set(students.map((s) => s.rollNumber));

  // Try each letter A-Z with sequential digits 01-99
  for (let letterIdx = 0; letterIdx < LETTERS.length; letterIdx++) {
    const letter = LETTERS[letterIdx];
    for (let num = 1; num <= 99; num++) {
      const digits = String(num).padStart(2, "0");
      const rollNumber = `${prefix}${letter}${digits}`;
      if (!existingRollNumbers.has(rollNumber)) {
        return rollNumber;
      }
    }
  }

  // Fallback: random generation (extremely unlikely to reach here)
  return generateUniqueRollNumber(prefix);
}

/**
 * Fallback: Generate a random unique roll number with the given prefix
 * Used when sequential generation exhausts all combinations
 */
async function generateUniqueRollNumber(prefix: string): Promise<string> {
  const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let attempts = 0;
  const maxAttempts = 100;

  while (attempts < maxAttempts) {
    const letter = LETTERS[Math.floor(Math.random() * LETTERS.length)];
    const digits = String(Math.floor(Math.random() * 99) + 1).padStart(2, "0");
    const rollNumber = `${prefix}${letter}${digits}`;

    const exists = await db.student.findUnique({
      where: { rollNumber },
    });

    if (!exists) {
      return rollNumber;
    }
    attempts++;
  }

  // Last resort: use timestamp-based suffix
  const letter = LETTERS[Math.floor(Math.random() * LETTERS.length)];
  const digits = String(Date.now() % 100).padStart(2, "0");
  return `${prefix}${letter}${digits}`;
}

/**
 * Validate roll number format (DDYY + 1 letter + 2 digits = 7 chars total)
 * DD = 2 digits (day), YY = 2 digits (year), Letter = A-Z, Digits = 01-99
 */
export function isValidRollNumber(rollNumber: string): boolean {
  return /^\d{2}\d{2}[A-Z]\d{2}$/.test(rollNumber);
}

/**
 * Parse a roll number into its component parts
 * Returns null if the format is invalid
 */
export function parseRollNumber(rollNumber: string): { day: string; year: string; letter: string; digits: string } | null {
  if (!isValidRollNumber(rollNumber)) return null;
  return {
    day: rollNumber.slice(0, 2),
    year: rollNumber.slice(2, 4),
    letter: rollNumber.slice(4, 5),
    digits: rollNumber.slice(5, 7),
  };
}
