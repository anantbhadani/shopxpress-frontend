export const RETURN_WINDOW_DAYS = 7;

export const formatOrderStatusLabel = (status) => {
  switch (status) {
    case "return_requested":
      return "Return Requested";
    case "return_approved":
      return "Return Approved";
    case "returned":
      return "Returned";
    case "refunded":
      return "Refunded";
    case "return_rejected":
      return "Return Declined";
    case "in_progress":
      return "In Progress";
    case "resolved":
      return "Resolved (Closed)";
    case "closed":
      return "Closed";
    default:
      return (status || "pending").replace(/_/g, " ");
  }
};

export const formatRefundStatusLabel = (refundStatus) => {
  switch (refundStatus) {
    case "pending":
      return "Pending Review";
    case "initiated":
      return "Refund Initiated";
    case "completed":
      return "Refund Completed";
    case "failed":
      return "Refund Failed";
    case "not_applicable":
      return "Replacement";
    default:
      return "Pending";
  }
};

export const formatRefundMethodLabel = (method) => {
  switch (method) {
    case "upi":
      return "UPI Transfer";
    case "bank_transfer":
      return "Bank Transfer";
    case "store_credit":
      return "Store Credit";
    default:
      return "Replacement";
  }
};

export const getReturnWindowStatus = (order) => {
  if (!order || order.status !== "delivered") {
    return { eligible: false, daysLeft: 0, expired: false };
  }
  const ts = order.deliveredAt;
  if (!ts) {
    return { eligible: true, daysLeft: RETURN_WINDOW_DAYS, expired: false };
  }
  const ms =
    typeof ts.toDate === "function"
      ? ts.toDate().getTime()
      : typeof ts._seconds === "number"
        ? ts._seconds * 1000
        : new Date(ts).getTime();
  if (!ms || Number.isNaN(ms)) {
    return { eligible: true, daysLeft: RETURN_WINDOW_DAYS, expired: false };
  }
  const windowMs = RETURN_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const elapsed = Date.now() - ms;
  const remainingDays = Math.ceil((windowMs - elapsed) / (24 * 60 * 60 * 1000));
  return {
    eligible: elapsed <= windowMs,
    daysLeft: Math.max(0, remainingDays),
    expired: elapsed > windowMs,
  };
};

export const isSupportTicketClosed = (status) =>
  status === "resolved" || status === "closed";

export const getOrderStatusClass = (status) => {
  switch (status) {
    case "delivered":
    case "refunded":
    case "resolved":
    case "closed":
      return "sx-status-chip sx-status-chip--delivered";
    case "shipped":
    case "return_approved":
    case "returned":
    case "in_progress":
      return "sx-status-chip sx-status-chip--shipped";
    case "cancelled":
    case "failed":
    case "return_rejected":
      return "sx-status-chip sx-status-chip--cancelled";
    case "return_requested":
      return "sx-status-chip sx-status-chip--return_requested";
    default:
      return "sx-status-chip sx-status-chip--pending";
  }
};
