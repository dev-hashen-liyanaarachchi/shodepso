import { NextRequest, NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

interface EmailOrderItem {
  productTitle: string;
  variantLabel: string;
  quantity: number;
  unitPrice: number;
}

interface OrderEmailPayload {
  type:
    | "order_placed"
    | "status_update"
    | "order_cancelled"
    | "bank_slip_rejected";
  to: string;
  customerName: string;
  orderNumber: string;
  total?: number;
  subtotal?: number;
  shippingFee?: number;
  paymentMethod?: string;
  shippingAddress?: {
    street: string;
    city: string;
    district: string;
  };
  items?: EmailOrderItem[];
  updatedProductTitle?: string;
  newStatus?: string;
  cancelReason?: string;
  cancelledBy?: "customer" | "seller" | "admin";
}

function formatRs(val: number): string {
  return `Rs. ${Math.round(val).toLocaleString("en-LK")}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildBrandLogoLockup(): string {
  return `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto 14px auto;background:#FFFFFF;border-radius:14px;border:1px solid #DFF2FC;">
        <tr>
          <td style="padding:8px 0 8px 16px;vertical-align:middle;">
            <img src="https://shodepso.com/shodepso-logo.png" alt="SHODEPSO" height="32" style="display:block;height:32px;width:auto;border:0;outline:none;" />
          </td>
          <td style="padding:8px 18px 8px 10px;vertical-align:middle;">
            <span style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:21px;font-weight:900;font-style:italic;letter-spacing:-0.6px;line-height:1;white-space:nowrap;">
              <span style="color:#091322;">SHO</span><span style="color:#22A8E3;">DEPSO</span>
            </span>
          </td>
        </tr>
      </table>`;
}

function buildOrderPlacedHtml(payload: OrderEmailPayload): string {
  const rows = (payload.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #E2E8F0;font-size:13px;color:#091322;">
          <strong>${escapeHtml(item.productTitle)}</strong><br/>
          <span style="font-size:11px;color:#64748B;">${escapeHtml(item.variantLabel)} × ${item.quantity}</span>
        </td>
        <td style="padding:12px 0;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:700;color:#091322;text-align:right;white-space:nowrap;">
          ${formatRs(item.unitPrice * item.quantity)}
        </td>
      </tr>`
    )
    .join("");

  const addr = payload.shippingAddress
    ? `${escapeHtml(payload.shippingAddress.street)}, ${escapeHtml(payload.shippingAddress.city)}, ${escapeHtml(payload.shippingAddress.district)}`
    : "Sri Lanka Islandwide";

  return `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#F4FAFE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:600px;margin:24px auto;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #D8EEF9;box-shadow:0 8px 30px rgba(9,19,34,0.08);">
    <div style="background:#091322;padding:28px 32px;text-align:center;border-bottom:4px solid #22A8E3;">
      ${buildBrandLogoLockup()}
      <h1 style="margin:0;color:#FFFFFF;font-size:22px;font-weight:800;letter-spacing:-0.3px;">
        Order Confirmed!
      </h1>
      <p style="margin:6px 0 0;color:#7DD3FC;font-size:13px;font-weight:600;">
        Order #${escapeHtml(payload.orderNumber)}
      </p>
    </div>

    <div style="padding:28px 32px;">
      <p style="margin:0 0 16px;font-size:14px;color:#091322;line-height:1.6;">
        Hi <strong>${escapeHtml(payload.customerName)}</strong>,<br/>
        Thank you for shopping with <strong>SHODEPSO</strong>! We&apos;ve received your order and notified our verified seller(s) to prepare your package for islandwide delivery.
      </p>

      <div style="background:#EFF8FD;border:1px solid #CDEBF9;border-radius:14px;padding:16px 20px;margin-bottom:22px;">
        <p style="margin:0 0 6px;font-size:11px;font-weight:800;text-transform:uppercase;color:#0E89C2;letter-spacing:0.6px;">
          Delivery &amp; Payment Details
        </p>
        <p style="margin:0;font-size:13px;color:#091322;line-height:1.6;">
          <strong>Address:</strong> ${addr}<br/>
          <strong>Payment:</strong> ${escapeHtml((payload.paymentMethod || "cod").replace("_", " ").toUpperCase())}
        </p>
      </div>

      <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
        <thead>
          <tr>
            <th align="left" style="padding-bottom:8px;border-bottom:2px solid #091322;font-size:11px;text-transform:uppercase;color:#64748B;">Item</th>
            <th align="right" style="padding-bottom:8px;border-bottom:2px solid #091322;font-size:11px;text-transform:uppercase;color:#64748B;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>

      <table width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px;font-size:13px;">
        <tr>
          <td style="padding:4px 0;color:#64748B;">Subtotal</td>
          <td align="right" style="padding:4px 0;font-weight:600;color:#091322;">${formatRs(payload.subtotal || 0)}</td>
        </tr>
        <tr>
          <td style="padding:4px 0;color:#64748B;">Delivery Fee</td>
          <td align="right" style="padding:4px 0;font-weight:700;color:#0E89C2;">${(payload.shippingFee || 0) === 0 ? "FREE" : formatRs(payload.shippingFee || 0)}</td>
        </tr>
        <tr>
          <td style="padding:10px 0 0;font-size:16px;font-weight:800;color:#091322;border-top:1px solid #E2E8F0;">Total</td>
          <td align="right" style="padding:10px 0 0;font-size:16px;font-weight:800;color:#22A8E3;border-top:1px solid #E2E8F0;">${formatRs(payload.total || 0)}</td>
        </tr>
      </table>

      <div style="text-align:center;margin-top:28px;">
        <a href="https://shodepso.com/orders" style="display:inline-block;background:#22A8E3;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:800;padding:13px 28px;border-radius:12px;">
          Track Your Order Live →
        </a>
      </div>
    </div>

    <div style="background:#091322;padding:18px 32px;text-align:center;color:#94A3B8;font-size:11px;line-height:1.6;">
      <strong style="color:#E2E8F0;">Please do not reply to this automated email (noreply@shodepso.com).</strong><br/>
      For support or order inquiries, please email us at <a href="mailto:support@shodepso.com" style="color:#38BDF8;text-decoration:none;font-weight:700;">support@shodepso.com</a><br/>
      <span style="color:#64748B;">© ${new Date().getFullYear()} SHODEPSO — Your Trusted Online Store</span>
    </div>
  </div>
</body>
</html>`;
}

function buildStatusUpdateHtml(payload: OrderEmailPayload): string {
  const status = (payload.newStatus || "").toLowerCase();
  const isDelivered = status === "delivered";
  const headline = isDelivered
    ? "Your Order Has Been Delivered!"
    : "Your Order Is On The Way!";
  const badgeText = isDelivered ? "DELIVERED" : "SHIPPED — OUT FOR DELIVERY";
  const bodyCopy = isDelivered
    ? `Great news! Your item <strong>${escapeHtml(payload.updatedProductTitle || "your package")}</strong> has been delivered. Thank you for shopping with <strong>SHODEPSO</strong> — we hope you love it!`
    : `Your item <strong>${escapeHtml(payload.updatedProductTitle || "your package")}</strong> has been handed over to our islandwide courier partner and is now on its way to you.`;
  const ctaText = isDelivered
    ? "View Order & Leave a Review →"
    : "Track Live Delivery →";

  return `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#F4FAFE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:560px;margin:24px auto;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #D8EEF9;box-shadow:0 8px 30px rgba(9,19,34,0.08);">
    <div style="background:#091322;padding:26px 28px;text-align:center;border-bottom:4px solid #22A8E3;">
      ${buildBrandLogoLockup()}
      <h1 style="margin:0;color:#FFFFFF;font-size:20px;font-weight:800;">${headline}</h1>
      <p style="margin:6px 0 0;color:#7DD3FC;font-size:12px;font-weight:700;">Order #${escapeHtml(payload.orderNumber)}</p>
    </div>
    <div style="padding:28px;">
      <p style="margin:0 0 16px;font-size:14px;color:#091322;line-height:1.6;">
        Hi <strong>${escapeHtml(payload.customerName)}</strong>,<br/>
        ${bodyCopy}
      </p>
      <div style="text-align:center;margin:20px 0;">
        <span style="display:inline-block;background:${isDelivered ? "#ECFDF5" : "#EFF8FD"};border:1px solid ${isDelivered ? "#10B981" : "#22A8E3"};color:${isDelivered ? "#047857" : "#0E89C2"};font-size:13px;font-weight:800;padding:10px 22px;border-radius:999px;">
          ${badgeText}
        </span>
      </div>
      <div style="text-align:center;margin-top:24px;">
        <a href="https://shodepso.com/orders" style="display:inline-block;background:#22A8E3;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:800;padding:12px 26px;border-radius:12px;">
          ${ctaText}
        </a>
      </div>
    </div>
    <div style="background:#091322;padding:16px 28px;text-align:center;color:#94A3B8;font-size:11px;line-height:1.6;">
      <strong style="color:#E2E8F0;">Please do not reply to this automated email (noreply@shodepso.com).</strong><br/>
      Questions? Contact us at <a href="mailto:support@shodepso.com" style="color:#38BDF8;text-decoration:none;font-weight:700;">support@shodepso.com</a>
    </div>
  </div>
</body>
</html>`;
}

function buildOrderCancelledHtml(payload: OrderEmailPayload): string {
  const byText =
    payload.cancelledBy === "admin"
      ? "SHODEPSO Admin Support (dispute / override cancellation)"
      : payload.cancelledBy === "seller"
      ? "the seller store upon your request"
      : "your request prior to seller confirmation";

  return `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#F4FAFE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:560px;margin:24px auto;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #FECDD3;box-shadow:0 8px 30px rgba(9,19,34,0.08);">
    <div style="background:#091322;padding:26px 28px;text-align:center;border-bottom:4px solid #E11D48;">
      ${buildBrandLogoLockup()}
      <h1 style="margin:0;color:#FFFFFF;font-size:20px;font-weight:800;">Order Item Cancelled</h1>
      <p style="margin:6px 0 0;color:#FDA4AF;font-size:12px;font-weight:700;">Order #${escapeHtml(payload.orderNumber)}</p>
    </div>
    <div style="padding:28px;">
      <p style="margin:0 0 16px;font-size:14px;color:#091322;line-height:1.6;">
        Hi <strong>${escapeHtml(payload.customerName)}</strong>,<br/>
        Your item <strong>${escapeHtml(payload.updatedProductTitle || "your order item")}</strong> has been cancelled by ${byText}.
      </p>
      <div style="background:#FFF1F2;border:1px solid #FECDD3;border-radius:14px;padding:14px 18px;margin-bottom:20px;">
        <p style="margin:0 0 4px;font-size:11px;font-weight:800;text-transform:uppercase;color:#BE123C;">Cancellation Details</p>
        <p style="margin:0;font-size:13px;color:#091322;line-height:1.6;">
          <strong>Reason:</strong> ${escapeHtml(payload.cancelReason || "Cancelled upon request")}<br/>
          ${payload.total ? `<strong>Item Amount:</strong> ${formatRs(payload.total)}` : ""}
        </p>
      </div>
      <div style="text-align:center;margin-top:20px;">
        <a href="https://shodepso.com/account?tab=returns" style="display:inline-block;background:#091322;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:800;padding:12px 26px;border-radius:12px;">
          View Returns &amp; Cancellations →
        </a>
      </div>
    </div>
    <div style="background:#091322;padding:16px 28px;text-align:center;color:#94A3B8;font-size:11px;line-height:1.6;">
      <strong style="color:#E2E8F0;">Please do not reply to this automated email (noreply@shodepso.com).</strong><br/>
      Need help? Contact <a href="mailto:support@shodepso.com" style="color:#38BDF8;text-decoration:none;font-weight:700;">support@shodepso.com</a>
    </div>
  </div>
</body>
</html>`;
}

function buildBankSlipRejectedHtml(payload: OrderEmailPayload): string {
  const reason = escapeHtml(
    payload.cancelReason ||
      "We could not verify the bank transfer slip submitted for this order."
  );
  const itemRows = (payload.items || [])
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 0;border-bottom:1px solid #E2E8F0;font-size:13px;color:#091322;">
          <strong>${escapeHtml(item.productTitle)}</strong><br/>
          <span style="font-size:11px;color:#64748B;">${escapeHtml(item.variantLabel)} × ${item.quantity}</span>
        </td>
        <td style="padding:10px 0;border-bottom:1px solid #E2E8F0;font-size:13px;font-weight:700;color:#091322;text-align:right;white-space:nowrap;">
          ${formatRs(item.unitPrice * item.quantity)}
        </td>
      </tr>`
    )
    .join("");

  return `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#F4FAFE;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <div style="max-width:580px;margin:24px auto;background:#FFFFFF;border-radius:20px;overflow:hidden;border:1px solid #FECDD3;box-shadow:0 8px 28px rgba(9,19,34,0.08);">
    <div style="background:#091322;padding:26px 28px;text-align:center;border-bottom:4px solid #E11D48;">
      ${buildBrandLogoLockup()}
      <h1 style="margin:0;color:#FFFFFF;font-size:21px;font-weight:800;">
        Bank Slip Rejected &amp; Order Cancelled
      </h1>
      <p style="margin:6px 0 0;color:#FDA4AF;font-size:13px;font-weight:700;">
        Order #${escapeHtml(payload.orderNumber)}
      </p>
    </div>
    <div style="padding:26px 28px;">
      <p style="margin:0 0 14px;font-size:14px;color:#091322;line-height:1.6;">
        Hi <strong>${escapeHtml(payload.customerName)}</strong>,<br/>
        Our finance verification team reviewed the bank transfer slip submitted for order <strong>#${escapeHtml(payload.orderNumber)}</strong> and could not approve the payment. As a result, this order has been <strong>automatically cancelled</strong> and the reserved items have been returned to store inventory.
      </p>
      <div style="background:#FFF1F2;border:1px solid #FECDD3;border-radius:14px;padding:14px 18px;margin-bottom:20px;">
        <p style="margin:0 0 4px;font-size:11px;font-weight:800;text-transform:uppercase;color:#BE123C;letter-spacing:0.5px;">
          Rejection Reason
        </p>
        <p style="margin:0;font-size:13px;color:#091322;line-height:1.5;font-weight:600;">
          ${reason}
        </p>
      </div>
      ${
        itemRows
          ? `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;">
              <thead>
                <tr>
                  <th align="left" style="padding-bottom:6px;border-bottom:2px solid #091322;font-size:11px;text-transform:uppercase;color:#64748B;">Cancelled Item(s)</th>
                  <th align="right" style="padding-bottom:6px;border-bottom:2px solid #091322;font-size:11px;text-transform:uppercase;color:#64748B;">Amount</th>
                </tr>
              </thead>
              <tbody>${itemRows}</tbody>
            </table>`
          : ""
      }
      <p style="margin:0 0 22px;font-size:13px;color:#475569;line-height:1.6;">
        If you believe this was a mistake or have already made a valid transfer, please contact <strong>support@shodepso.com</strong> with your bank reference number, or place a new order with a clear bank transfer receipt or Cash on Delivery.
      </p>
      <div style="text-align:center;">
        <a href="https://shodepso.com/shop" style="display:inline-block;background:#091322;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:800;padding:12px 26px;border-radius:12px;">
          Browse SHODEPSO Marketplace →
        </a>
      </div>
    </div>
    <div style="background:#091322;padding:16px 28px;text-align:center;color:#94A3B8;font-size:11px;line-height:1.6;">
      <strong style="color:#E2E8F0;">Please do not reply to this automated email (noreply@shodepso.com).</strong><br/>
      Need help? Contact <a href="mailto:support@shodepso.com" style="color:#38BDF8;text-decoration:none;font-weight:700;">support@shodepso.com</a>
    </div>
  </div>
</body>
</html>`;
}

export async function POST(req: NextRequest) {
  try {
    const payload = (await req.json()) as OrderEmailPayload;
    if (!payload.to || !payload.orderNumber) {
      return NextResponse.json(
        { error: "Missing recipient or orderNumber" },
        { status: 400 }
      );
    }

    // Read RESEND_API_KEY from Cloudflare Worker Secret OR local process.env
    let apiKey = process.env.RESEND_API_KEY || "";
    if (!apiKey) {
      try {
        const { env } = await getCloudflareContext({ async: true });
        apiKey =
          (env as unknown as { RESEND_API_KEY?: string })?.RESEND_API_KEY || "";
      } catch {
        // local dev outside wrangler
      }
    }

    if (!apiKey) {
      return NextResponse.json({
        skipped: true,
        reason: "RESEND_API_KEY not configured yet",
      });
    }

    const isPlaced = payload.type === "order_placed";
    const isCancelled = payload.type === "order_cancelled";
    const isBankRejected = payload.type === "bank_slip_rejected";
    const statusLower = (payload.newStatus || "").toLowerCase();

    // Only send emails for placed, cancelled, bank_slip_rejected, shipped, and delivered
    if (
      !isPlaced &&
      !isCancelled &&
      !isBankRejected &&
      statusLower !== "shipped" &&
      statusLower !== "delivered"
    ) {
      return NextResponse.json({
        skipped: true,
        reason: `Status '${statusLower}' does not trigger customer email`,
      });
    }

    const subject = isPlaced
      ? `SHODEPSO Order Confirmed — #${payload.orderNumber}`
      : isBankRejected
      ? `Bank Slip Rejected & Order Cancelled — #${payload.orderNumber}`
      : isCancelled
      ? `Order Cancelled — #${payload.orderNumber}`
      : statusLower === "delivered"
      ? `Delivered! Your SHODEPSO Order #${payload.orderNumber} Has Arrived`
      : `Your SHODEPSO Order #${payload.orderNumber} Has Shipped!`;

    const html = isPlaced
      ? buildOrderPlacedHtml(payload)
      : isBankRejected
      ? buildBankSlipRejectedHtml(payload)
      : isCancelled
      ? buildOrderCancelledHtml(payload)
      : buildStatusUpdateHtml(payload);

    const resendRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "SHODEPSO <noreply@shodepso.com>",
        to: [payload.to],
        reply_to: "support@shodepso.com",
        subject,
        html,
      }),
    });

    const data = await resendRes.json();
    if (!resendRes.ok) {
      return NextResponse.json(
        { error: "Resend API rejected email", details: data },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, id: (data as { id?: string }).id });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Email send failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
