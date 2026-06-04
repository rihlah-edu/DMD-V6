import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/fees/stats - Fee statistics
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const madrasaId = req.nextUrl.searchParams.get("madrasaId");
    const month = req.nextUrl.searchParams.get("month");
    const year = req.nextUrl.searchParams.get("year");

    if (!madrasaId) {
      return NextResponse.json({ error: "madrasaId is required" }, { status: 400 });
    }

    const where: any = { madrasaId };
    if (month) where.month = Number(month);
    if (year) where.year = Number(year);

    const feeRecords = await db.feeRecord.findMany({
      where,
      select: {
        payableAmount: true,
        paidAmount: true,
        status: true,
        month: true,
        year: true,
      },
    });

    const totalExpected = feeRecords.reduce((sum, r) => sum + r.payableAmount, 0);
    const totalCollected = feeRecords.reduce((sum, r) => sum + r.paidAmount, 0);
    const totalOutstanding = totalExpected - totalCollected;
    const collectionRate = totalExpected > 0 ? Math.round((totalCollected / totalExpected) * 100) : 0;

    // Monthly trend for the last 6 months
    const now = new Date();
    const monthlyTrend: { month: number; year: number; expected: number; collected: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const m = d.getMonth() + 1;
      const y = d.getFullYear();
      const monthRecords = feeRecords.filter((r) => r.month === m && r.year === y);
      monthlyTrend.push({
        month: m,
        year: y,
        expected: monthRecords.reduce((s, r) => s + r.payableAmount, 0),
        collected: monthRecords.reduce((s, r) => s + r.paidAmount, 0),
      });
    }

    // Status counts
    const statusCounts = {
      UNPAID: feeRecords.filter((r) => r.status === "UNPAID").length,
      PARTIAL: feeRecords.filter((r) => r.status === "PARTIAL").length,
      PAID: feeRecords.filter((r) => r.status === "PAID").length,
    };

    return NextResponse.json({
      totalExpected,
      totalCollected,
      totalOutstanding,
      collectionRate,
      statusCounts,
      monthlyTrend,
      totalRecords: feeRecords.length,
    });
  } catch (error) {
    console.error("Fee stats GET error:", error);
    return NextResponse.json({ error: "Error loading fee statistics" }, { status: 500 });
  }
}
