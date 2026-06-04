import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/session";

// GET /api/admin/subscriptions - Get all subscriptions (optionally filtered by madrasaId)
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }
    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ایڈمن رسائی رکھتا ہے" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const madrasaId = searchParams.get("madrasaId");
    const status = searchParams.get("status");

    const where: any = {};
    if (madrasaId) where.madrasaId = madrasaId;
    if (status) where.status = status;

    const subscriptions = await db.subscription.findMany({
      where,
      include: {
        madrasa: {
          select: {
            id: true,
            name: true,
            nazim: {
              select: { id: true, name: true, phone: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    // Compute subscription stats
    const stats = {
      totalSubscriptions: subscriptions.length,
      activeSubscriptions: subscriptions.filter((s) => s.status === "ACTIVE").length,
      expiredSubscriptions: subscriptions.filter((s) => s.status === "EXPIRED").length,
      cancelledSubscriptions: subscriptions.filter((s) => s.status === "CANCELLED").length,
      totalRevenue: subscriptions.filter((s) => s.status === "ACTIVE").reduce((sum, s) => sum + s.amount, 0),
      premiumCount: subscriptions.filter((s) => s.plan === "PREMIUM" && s.status === "ACTIVE").length,
      basicCount: subscriptions.filter((s) => s.plan === "BASIC" && s.status === "ACTIVE").length,
      freeCount: subscriptions.filter((s) => s.plan === "FREE" && s.status === "ACTIVE").length,
    };

    return NextResponse.json({ subscriptions, stats });
  } catch (error) {
    console.error("Subscriptions GET error:", error);
    return NextResponse.json({ error: "سبسکرپشن لوڈ کرنے میں مسئلہ" }, { status: 500 });
  }
}

// POST /api/admin/subscriptions - Create a new subscription
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }
    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ایڈمن رسائی رکھتا ہے" }, { status: 403 });
    }

    const body = await req.json();
    const { madrasaId, plan, startDate, endDate, amount, paymentMethod, paymentRef, notes } = body;

    if (!madrasaId || !plan) {
      return NextResponse.json({ error: "مدرسہ ID اور پلان ضروری ہیں" }, { status: 400 });
    }

    if (!["BASIC", "PREMIUM"].includes(plan)) {
      return NextResponse.json({ error: "پلان غلط ہے (صرف BASIC یا PREMIUM)" }, { status: 400 });
    }

    // Verify madrasa exists
    const madrasa = await db.madrasa.findUnique({ where: { id: madrasaId } });
    if (!madrasa) {
      return NextResponse.json({ error: "مدرسہ نہیں ملا" }, { status: 404 });
    }

    // Cancel any existing ACTIVE subscriptions for this madrasa
    await db.subscription.updateMany({
      where: { madrasaId, status: "ACTIVE" },
      data: { status: "CANCELLED" },
    });

    // Create new subscription
    const subscription = await db.subscription.create({
      data: {
        madrasaId,
        plan,
        startDate: startDate ? new Date(startDate) : new Date(),
        endDate: endDate ? new Date(endDate) : null,
        amount: amount || 0,
        paymentMethod: paymentMethod || null,
        paymentRef: paymentRef || null,
        notes: notes || null,
        status: "ACTIVE",
      },
    });

    // Update madrasa premium status based on plan and set subscriptionChangedAt
    const isPremium = plan === "PREMIUM";
    await db.madrasa.update({
      where: { id: madrasaId },
      data: { isPremium, subscriptionChangedAt: new Date() },
    });

    // Update nazim isPremium
    await db.user.update({
      where: { id: madrasa.nazimId },
      data: { isPremium },
    });

    return NextResponse.json({ subscription, message: "سبسکرپشن کامیابی سے بنائی گئی" });
  } catch (error) {
    console.error("Subscription POST error:", error);
    return NextResponse.json({ error: "سبسکرپشن بنانے میں مسئلہ" }, { status: 500 });
  }
}

// PUT /api/admin/subscriptions - Update a subscription
export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "غیر مجاز" }, { status: 401 });
    }
    if (user.role !== "ADMIN") {
      return NextResponse.json({ error: "صرف ایڈمن رسائی رکھتا ہے" }, { status: 403 });
    }

    const body = await req.json();
    const { subscriptionId, action } = body;

    if (!subscriptionId || !action) {
      return NextResponse.json({ error: "سبسکرپشن ID اور عمل ضروری ہیں" }, { status: 400 });
    }

    const subscription = await db.subscription.findUnique({
      where: { id: subscriptionId },
      include: { madrasa: true },
    });

    if (!subscription) {
      return NextResponse.json({ error: "سبسکرپشن نہیں ملی" }, { status: 404 });
    }

    if (action === "CANCEL") {
      await db.subscription.update({
        where: { id: subscriptionId },
        data: { status: "CANCELLED" },
      });
      // Downgrade madrasa and set subscriptionChangedAt
      await db.madrasa.update({
        where: { id: subscription.madrasaId },
        data: { isPremium: false, subscriptionChangedAt: new Date() },
      });
      await db.user.update({
        where: { id: subscription.madrasa.nazimId },
        data: { isPremium: false },
      });
      return NextResponse.json({ message: "سبسکرپشن منسوخ کر دی گئی" });
    }

    if (action === "RENEW") {
      const { endDate, amount, paymentMethod, paymentRef, plan } = body;

      // Cancel existing active subscription
      await db.subscription.update({
        where: { id: subscriptionId },
        data: { status: "EXPIRED" },
      });

      // Create new subscription (renewal)
      const newSub = await db.subscription.create({
        data: {
          madrasaId: subscription.madrasaId,
          plan: plan || subscription.plan,
          startDate: new Date(),
          endDate: endDate ? new Date(endDate) : null,
          amount: amount ?? subscription.amount,
          paymentMethod: paymentMethod || null,
          paymentRef: paymentRef || null,
          notes: null,
          status: "ACTIVE",
        },
      });

      const isPremium = (plan || subscription.plan) === "PREMIUM";
      await db.madrasa.update({
        where: { id: subscription.madrasaId },
        data: { isPremium, subscriptionChangedAt: new Date() },
      });
      await db.user.update({
        where: { id: subscription.madrasa.nazimId },
        data: { isPremium },
      });

      return NextResponse.json({ subscription: newSub, message: "سبسکرپشن تجدید ہو گئی" });
    }

    if (action === "UPDATE") {
      const { plan, endDate, amount, paymentMethod, paymentRef, notes } = body;
      const updateData: any = {};
      if (plan) updateData.plan = plan;
      if (endDate !== undefined) updateData.endDate = endDate ? new Date(endDate) : null;
      if (amount !== undefined) updateData.amount = amount;
      if (paymentMethod !== undefined) updateData.paymentMethod = paymentMethod;
      if (paymentRef !== undefined) updateData.paymentRef = paymentRef;
      if (notes !== undefined) updateData.notes = notes;

      await db.subscription.update({
        where: { id: subscriptionId },
        data: updateData,
      });

      // Update premium status if plan changed and set subscriptionChangedAt
      if (plan) {
        const isPremium = plan === "PREMIUM";
        await db.madrasa.update({
          where: { id: subscription.madrasaId },
          data: { isPremium, subscriptionChangedAt: new Date() },
        });
        await db.user.update({
          where: { id: subscription.madrasa.nazimId },
          data: { isPremium },
        });
      } else {
        // Even if plan didn't change, other subscription details changed
        await db.madrasa.update({
          where: { id: subscription.madrasaId },
          data: { subscriptionChangedAt: new Date() },
        });
      }

      return NextResponse.json({ message: "سبسکرپشن اپڈیٹ ہو گئی" });
    }

    return NextResponse.json({ error: "غلط عمل" }, { status: 400 });
  } catch (error) {
    console.error("Subscription PUT error:", error);
    return NextResponse.json({ error: "سبسکرپشن اپڈیٹ میں مسئلہ" }, { status: 500 });
  }
}
