import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/fees/[id] - Single fee record detail with payments
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    const feeRecord = await db.feeRecord.findUnique({
      where: { id },
      include: {
        student: {
          select: {
            id: true,
            name: true,
            fatherName: true,
            rollNumber: true,
            currentClass: { select: { id: true, name: true } },
          },
        },
        payments: {
          include: {
            feeRecord: { select: { id: true } },
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!feeRecord) {
      return NextResponse.json({ error: "Fee record not found" }, { status: 404 });
    }

    return NextResponse.json({ feeRecord });
  } catch (error) {
    console.error("Fee record GET error:", error);
    return NextResponse.json({ error: "Error loading fee record" }, { status: 500 });
  }
}

// PUT /api/fees/[id] - Update fee record (notes, dueDate)
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only administrators can update fee records" }, { status: 403 });
    }

    const { id } = await params;
    const body = await req.json();
    const { notes, dueDate } = body;

    const updateData: any = {};
    if (notes !== undefined) updateData.notes = notes || null;
    if (dueDate !== undefined) updateData.dueDate = dueDate ? new Date(dueDate) : null;

    const feeRecord = await db.feeRecord.update({
      where: { id },
      data: updateData,
      include: {
        student: {
          select: { id: true, name: true, fatherName: true, rollNumber: true },
        },
        payments: { orderBy: { createdAt: "desc" } },
      },
    });

    return NextResponse.json({ feeRecord });
  } catch (error) {
    console.error("Fee record PUT error:", error);
    return NextResponse.json({ error: "Error updating fee record" }, { status: 500 });
  }
}

// DELETE /api/fees/[id] - Delete fee record
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role !== "NAZIM" && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only administrators can delete fee records" }, { status: 403 });
    }

    const { id } = await params;

    const feeRecord = await db.feeRecord.findUnique({ where: { id } });
    if (!feeRecord) {
      return NextResponse.json({ error: "Fee record not found" }, { status: 404 });
    }

    // Delete payments first (cascade should handle this, but be safe)
    await db.feePayment.deleteMany({ where: { feeRecordId: id } });
    await db.feeRecord.delete({ where: { id } });

    return NextResponse.json({ message: "Fee record deleted" });
  } catch (error) {
    console.error("Fee record DELETE error:", error);
    return NextResponse.json({ error: "Error deleting fee record" }, { status: 500 });
  }
}
