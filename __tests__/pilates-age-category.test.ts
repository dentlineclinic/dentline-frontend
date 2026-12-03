/**
 * Focused tests for the five Pilates age categories.
 *
 * These tests run without a DOM or API — they verify the pure data
 * contracts that every component and form depends on.
 *
 * Run:  npx jest __tests__/pilates-age-category.test.ts
 */

import {
  AGE_CATEGORY_LABELS,
  AGE_CATEGORY_COLORS,
  type AgeCategory,
  type CreatePilatesProgramRequest,
  type CreatePilatesPackageRequest,
} from "@/services/pilatesService";

// ─── 1. Exact set of five enum values ────────────────────────────────────────

const EXPECTED_VALUES: AgeCategory[] = [
  "KID",
  "TEEN",
  "YOUNG_ADULT",
  "ADULT",
  "AGING",
];

test("AGE_CATEGORY_LABELS has an entry for every expected enum value", () => {
  for (const value of EXPECTED_VALUES) {
    expect(AGE_CATEGORY_LABELS).toHaveProperty(value);
  }
});

test("AGE_CATEGORY_COLORS has an entry for every expected enum value", () => {
  for (const value of EXPECTED_VALUES) {
    expect(AGE_CATEGORY_COLORS).toHaveProperty(value);
  }
});

test("AGE_CATEGORY_LABELS has exactly five entries — no old values remain", () => {
  expect(Object.keys(AGE_CATEGORY_LABELS)).toHaveLength(5);
});

test("AGE_CATEGORY_COLORS has exactly five entries — no old values remain", () => {
  expect(Object.keys(AGE_CATEGORY_COLORS)).toHaveLength(5);
});

// ─── 2. Old four-category set is gone ────────────────────────────────────────

const OLD_ONLY_VALUES = ["ADULT", "AGING"]; // these overlap — only the old range strings matter
const REMOVED_NEVER_EXISTED = ["CHILD", "SENIOR", "ELDERLY"];

test("No removed-only keys exist in labels", () => {
  for (const key of REMOVED_NEVER_EXISTED) {
    expect(AGE_CATEGORY_LABELS).not.toHaveProperty(key);
  }
});

// ─── 3. Display labels use the exact specified strings ───────────────────────

test("KID label is correct", () => {
  expect(AGE_CATEGORY_LABELS.KID).toBe("Kids (ages 5–12)");
});

test("TEEN label is correct", () => {
  expect(AGE_CATEGORY_LABELS.TEEN).toBe("Teens (ages 13–17)");
});

test("YOUNG_ADULT label is correct", () => {
  expect(AGE_CATEGORY_LABELS.YOUNG_ADULT).toBe("Young adults (ages 18–35)");
});

test("ADULT label is correct", () => {
  expect(AGE_CATEGORY_LABELS.ADULT).toBe("Adults (ages 36–55)");
});

test("AGING label is correct", () => {
  expect(AGE_CATEGORY_LABELS.AGING).toBe("Active aging (ages 56+)");
});

// ─── 4. API request shapes accept YOUNG_ADULT ────────────────────────────────

test("CreatePilatesProgramRequest accepts YOUNG_ADULT as ageCategory", () => {
  const req: CreatePilatesProgramRequest = {
    name: "Core Flow",
    ageCategory: "YOUNG_ADULT",
    isActive: true,
  };
  expect(req.ageCategory).toBe("YOUNG_ADULT");
});

test("CreatePilatesPackageRequest accepts YOUNG_ADULT as ageCategory", () => {
  const req: CreatePilatesPackageRequest = {
    name: "10-Class Pack",
    creditCount: 10,
    price: 50000,
    validityDays: 60,
    ageCategory: "YOUNG_ADULT",
    isActive: true,
  };
  expect(req.ageCategory).toBe("YOUNG_ADULT");
});

test("CreatePilatesProgramRequest accepts all five values", () => {
  for (const cat of EXPECTED_VALUES) {
    const req: CreatePilatesProgramRequest = {
      name: "Test",
      ageCategory: cat,
      isActive: true,
    };
    expect(req.ageCategory).toBe(cat);
  }
});

test("CreatePilatesPackageRequest accepts all five values", () => {
  for (const cat of EXPECTED_VALUES) {
    const req: CreatePilatesPackageRequest = {
      name: "Pack",
      creditCount: 5,
      price: 10000,
      validityDays: 30,
      ageCategory: cat,
      isActive: true,
    };
    expect(req.ageCategory).toBe(cat);
  }
});

// ─── 5. Each color value is a valid Tailwind class string ────────────────────

test("Every color entry contains both a background and text class", () => {
  for (const [key, value] of Object.entries(AGE_CATEGORY_COLORS)) {
    expect(value).toMatch(/bg-\[/);
    expect(value).toMatch(/text-\[/);
  }
});
