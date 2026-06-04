import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// POST /api/fees/pay - Record a fee payment
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only administrators can collect payments" }, { status: 403 });
    }

    const body = await req.json();
    const { feeRecordId, amount, paymentMethod, paymentRef, notes } = body;

    if (!feeRecordId || !amount || amount <= 0) {
      return NextResponse.json({ error: "feeRecordId and valid amount are required" }, { status: 400 });
    }

    const feeRecord = await db.feeRecord.findUnique({
      where: { id: feeRecordId },
    });

    if (!feeRecord) {
      return NextResponse.json({ error: "Fee record not found" }, { status: 404 });
    }

    const remaining = feeRecord.payableAmount - feeRecord.paidAmount;
    if (amount > remaining) {
      return NextResponse.json(
        { error: `Payment amount exceeds remaining balance of Rs ${remaining.toLocaleString()}` },
        { status: 400 }
      );
    }

    // Create payment
    const payment = await db.feePayment.create({
      data: {
        feeRecordId,
        amount: Number(amount),
        paymentMethod: paymentMethod || "CASH",
        paymentRef: paymentRef || null,
        receivedBy: user.id,
        notes: notes || null,
      },
    });

    // Update fee record
    const newPaidAmount = feeRecord.paidAmount + Number(amount);
    const newStatus = newPaidAmount >= feeRecord.payableAmount ? "PAID" : "PARTIAL";
    const paidAt = newStatus === "PAID" ? new Date() : null;

    const updatedRecord = await db.feeRecord.update({
      where: { id: feeRecordId },
      data: {
        paidAmount: newPaidAmount,
        status: newStatus,
        paidAt,
      },
      include: {
        student: {
          select: { id: true, name: true, fatherName: true, rollNumber: true },
        },
        payments: { orderBy: { createdAt: "desc" } },
      },
    });

    return NextResponse.json({ payment, feeRecord: updatedRecord }, { status: 201 });
  } catch (error) {
    console.error("Fee payment POST error:", error);
    return NextResponse.json({ error: "Error recording payment" }, { status: 500 });
  }
}
