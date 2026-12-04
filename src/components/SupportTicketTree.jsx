import React, { useMemo, useState } from "react";
import {
  Alert,
  Box,
  FormControl,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import {
  FiChevronDown,
  FiChevronRight,
  FiFolder,
  FiHash,
  FiMessageSquare,
  FiSearch,
} from "react-icons/fi";
import {
  formatOrderStatusLabel,
  getOrderStatusClass,
  isSupportTicketClosed,
} from "../utils/orderStatus";
import { formatAdminOrderDate } from "../utils/shippingLabel";
import { formatTicketCode, groupTicketsByIssueType } from "../utils/supportTickets";

/**
 * Renders support tickets as a Parent (Issue Type) -> Child (Ticket ID)
 * conversation hierarchy for both customer and admin support views.
 */
const SupportTicketTree = ({
  tickets = [],
  mode = "customer",
  replyDrafts = {},
  onReplyDraftChange,
  sendingReplyId = null,
  onSendReply,
  orders = [],
  orderStatusOptions = [],
  allowedOrderTransitions = {},
  onOrderStatusChange,
  onTicketStatusChange,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedIssueType, setSelectedIssueType] = useState("all");
  const [collapsedParents, setCollapsedParents] = useState({});
  const [expandedOverrides, setExpandedOverrides] = useState({});

  const allGroups = useMemo(() => groupTicketsByIssueType(tickets), [tickets]);

  const filteredTickets = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return tickets.filter((ticket) => {
      const issueType = (ticket?.category || "General Question").trim() || "General Question";
      if (selectedIssueType !== "all" && issueType !== selectedIssueType) {
        return false;
      }
      if (!query) return true;
      const ticketCode = formatTicketCode(ticket).toLowerCase();
      const orderCode = String(ticket?.orderCode || "").toLowerCase();
      const subject = String(ticket?.subject || "").toLowerCase();
      const customer = String(ticket?.userName || ticket?.userEmail || "").toLowerCase();
      return (
        ticketCode.includes(query) ||
        orderCode.includes(query) ||
        subject.includes(query) ||
        issueType.toLowerCase().includes(query) ||
        customer.includes(query)
      );
    });
  }, [tickets, selectedIssueType, searchTerm]);

  const visibleGroups = useMemo(
    () => groupTicketsByIssueType(filteredTickets),
    [filteredTickets]
  );

  const totalCount = tickets.length;
  const isAdmin = mode === "admin";

  const isTicketExpanded = (ticket) => {
    if (Object.prototype.hasOwnProperty.call(expandedOverrides, ticket.id)) {
      return expandedOverrides[ticket.id];
    }
    if (totalCount === 1 || filteredTickets.length === 1) {
      return true;
    }
    return !isSupportTicketClosed(ticket.status);
  };

  const toggleParent = (issueType) => {
    setCollapsedParents((prev) => ({
      ...prev,
      [issueType]: !prev[issueType],
    }));
  };

  const toggleChild = (ticket) => {
    const current = isTicketExpanded(ticket);
    setExpandedOverrides((prev) => ({
      ...prev,
      [ticket.id]: !current,
    }));
  };

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {totalCount > 1 && (
        <div className="sx-ticket-toolbar">
          <div className="sx-orders-search" style={{ maxWidth: 360 }}>
            <FiSearch size={14} color="#77716c" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search tickets by Ticket ID, order, or subject"
              placeholder="Search Ticket ID (TKT-...), order #, or subject..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="sx-tabs" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`sx-tab ${selectedIssueType === "all" ? "is-active" : ""}`}
              onClick={() => setSelectedIssueType("all")}
            >
              All Issue Types ({totalCount})
            </button>
            {allGroups.map((group) => (
              <button
                key={group.issueType}
                type="button"
                className={`sx-tab ${selectedIssueType === group.issueType ? "is-active" : ""}`}
                onClick={() => setSelectedIssueType(group.issueType)}
              >
                {group.issueType} ({group.totalCount})
              </button>
            ))}
          </div>
        </div>
      )}

      {visibleGroups.length === 0 ? (
        <Alert severity="info" sx={{ borderRadius: "14px" }}>
          No support tickets matched your Ticket ID or Issue Type filter.
        </Alert>
      ) : (
        visibleGroups.map((group) => {
          const isParentCollapsed = Boolean(collapsedParents[group.issueType]);
          return (
            <section
              key={group.issueType}
              className="sx-ticket-parent"
              aria-label={`Issue group ${group.issueType}`}
            >
              <button
                type="button"
                className="sx-ticket-parent__header"
                aria-expanded={!isParentCollapsed}
                onClick={() => toggleParent(group.issueType)}
              >
                <span className="sx-ticket-parent__title">
                  <span className="sx-ticket-parent__icon" aria-hidden="true">
                    <FiFolder size={15} />
                  </span>
                  <span>
                    <span className="sx-ticket-parent__kicker">Issue Type</span>
                    <strong>{group.issueType}</strong>
                  </span>
                </span>
                <span className="sx-ticket-parent__counts">
                  {group.openCount > 0 && (
                    <span className="sx-status-chip sx-status-chip--open">
                      {group.openCount} Active
                    </span>
                  )}
                  {group.closedCount > 0 && (
                    <span className="sx-status-chip sx-status-chip--delivered">
                      {group.closedCount} Closed
                    </span>
                  )}
                  <span style={{ fontSize: 12, fontWeight: 700, color: "#77716c" }}>
                    {group.totalCount} {group.totalCount === 1 ? "chat" : "chats"}
                  </span>
                  {isParentCollapsed ? (
                    <FiChevronRight size={16} aria-hidden="true" />
                  ) : (
                    <FiChevronDown size={16} aria-hidden="true" />
                  )}
                </span>
              </button>

              {!isParentCollapsed && (
                <div className="sx-ticket-children">
                  {group.tickets.map((ticket) => {
                    const ticketCode = formatTicketCode(ticket);
                    const expanded = isTicketExpanded(ticket);
                    const closed = isSupportTicketClosed(ticket.status);
                    const msgCount = Array.isArray(ticket.messages) ? ticket.messages.length : 0;

                    const linkedOrder =
                      isAdmin && ticket.orderId
                        ? orders.find(
                            (o) => o.id === ticket.orderId || o.orderId === ticket.orderCode
                          )
                        : null;
                    const linkedStatus = linkedOrder?.status || "pending";
                    const linkedAllowed = allowedOrderTransitions[linkedStatus] || [];

                    return (
                      <article key={ticket.id} className="sx-ticket-child">
                        <div className="sx-ticket-child__top">
                          <button
                            type="button"
                            className="sx-ticket-summary-btn"
                            aria-expanded={expanded}
                            onClick={() => toggleChild(ticket)}
                          >
                            <span className="sx-ticket-id-badge">
                              <FiHash size={11} aria-hidden="true" />
                              {ticketCode}
                            </span>
                            <span style={{ minWidth: 0, textAlign: "left" }}>
                              <strong style={{ display: "block", fontSize: 14, color: "#211d1b" }}>
                                {ticket.subject}
                              </strong>
                              <span style={{ display: "block", fontSize: 12, color: "#77716c" }}>
                                {isAdmin && (ticket.userName || ticket.userEmail)
                                  ? `${ticket.userName || ticket.userEmail} · `
                                  : ""}
                                {ticket.orderCode ? `Order #${ticket.orderCode} · ` : ""}
                                {formatAdminOrderDate(ticket.createdAt, isAdmin)}
                                {` · ${msgCount} ${msgCount === 1 ? "message" : "messages"}`}
                              </span>
                            </span>
                          </button>

                          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                            {isAdmin ? (
                              <>
                                {linkedOrder && (
                                  <FormControl size="small" style={{ minWidth: 185 }}>
                                    <Select
                                      value={linkedStatus}
                                      SelectDisplayProps={{
                                        "aria-label": `Order status for ticket order ${linkedOrder.orderId || linkedOrder.id}`,
                                      }}
                                      onChange={(e) => {
                                        const nextStatus = e.target.value;
                                        if (nextStatus === linkedStatus) return;
                                        onOrderStatusChange?.(linkedOrder.id, nextStatus);
                                      }}
                                      disabled={linkedAllowed.length === 0}
                                    >
                                      {orderStatusOptions
                                        .filter((opt) => {
                                          if (
                                            opt.value === linkedStatus ||
                                            linkedAllowed.includes(opt.value)
                                          ) {
                                            return true;
                                          }
                                          return [
                                            "pending",
                                            "processing",
                                            "shipped",
                                            "delivered",
                                          ].includes(opt.value);
                                        })
                                        .map((opt) => (
                                          <MenuItem
                                            key={opt.value}
                                            value={opt.value}
                                            disabled={
                                              opt.value !== linkedStatus &&
                                              !linkedAllowed.includes(opt.value)
                                            }
                                          >
                                            Order: {opt.label}
                                          </MenuItem>
                                        ))}
                                    </Select>
                                  </FormControl>
                                )}
                                <FormControl size="small" style={{ minWidth: 165 }}>
                                  <Select
                                    value={ticket.status || "open"}
                                    SelectDisplayProps={{
                                      "aria-label": `Support ticket status for ${ticket.subject}`,
                                    }}
                                    onChange={(e) =>
                                      onTicketStatusChange?.(ticket.id, e.target.value)
                                    }
                                  >
                                    <MenuItem value="open">Open</MenuItem>
                                    <MenuItem value="in_progress">In Progress</MenuItem>
                                    <MenuItem value="resolved">Resolved (Closed)</MenuItem>
                                    <MenuItem value="closed">Closed</MenuItem>
                                  </Select>
                                </FormControl>
                              </>
                            ) : (
                              <span className={getOrderStatusClass(ticket.status)}>
                                {formatOrderStatusLabel(ticket.status)}
                              </span>
                            )}

                            <button
                              type="button"
                              className="sx-ticket-expand-btn"
                              aria-label={
                                expanded
                                  ? `Collapse ${ticketCode}`
                                  : `Expand ${ticketCode}`
                              }
                              onClick={() => toggleChild(ticket)}
                            >
                              {expanded ? (
                                <FiChevronDown size={15} aria-hidden="true" />
                              ) : (
                                <FiChevronRight size={15} aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </div>

                        {expanded && (
                          <div className="sx-ticket-child__body">
                            <div className="sx-thread-list">
                              {(ticket.messages || []).map((msg, idx) => (
                                <div
                                  key={idx}
                                  className={`sx-bubble ${
                                    msg.senderRole === "admin"
                                      ? "sx-bubble--admin"
                                      : "sx-bubble--customer"
                                  }`}
                                >
                                  <div className="sx-bubble__meta">
                                    {msg.senderRole === "admin"
                                      ? "ShopXpress Support"
                                      : isAdmin
                                        ? msg.senderName || "Customer"
                                        : "You"}
                                  </div>
                                  <div>{msg.text}</div>
                                </div>
                              ))}
                            </div>

                            {closed ? (
                              <Alert
                                severity={isAdmin ? "info" : "success"}
                                sx={{ mt: 1.5, borderRadius: "12px" }}
                              >
                                {isAdmin
                                  ? `Ticket #${ticketCode} closed. Change status above to Open or In Progress to reopen conversation.`
                                  : `Ticket #${ticketCode} has been marked as resolved & closed. Need further help? Submit a new support request on the left.`}
                              </Alert>
                            ) : (
                              <Box display="flex" gap={1} mt={1.5}>
                                <TextField
                                  fullWidth
                                  size="small"
                                  placeholder={
                                    isAdmin ? "Reply to customer..." : "Write a follow-up message..."
                                  }
                                  value={replyDrafts[ticket.id] || ""}
                                  onChange={(e) =>
                                    onReplyDraftChange?.(ticket.id, e.target.value)
                                  }
                                />
                                <button
                                  type="button"
                                  className={
                                    isAdmin ? "sx-pill-btn sx-pill-btn--accent" : "sx-pill-btn"
                                  }
                                  style={{
                                    padding: isAdmin ? "8px 18px" : "8px 16px",
                                    whiteSpace: "nowrap",
                                  }}
                                  disabled={
                                    sendingReplyId === ticket.id ||
                                    !(replyDrafts[ticket.id] || "").trim()
                                  }
                                  onClick={() => onSendReply?.(ticket.id)}
                                >
                                  <FiMessageSquare
                                    size={isAdmin ? 14 : 13}
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {sendingReplyId === ticket.id
                                      ? "Sending..."
                                      : isAdmin
                                        ? "Send Reply"
                                        : "Reply"}
                                  </span>
                                </button>
                              </Box>
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
};

export default SupportTicketTree;
