import { isSupportTicketClosed } from "./orderStatus";

/**
 * Formats a stable, readable Ticket ID (e.g. "TKT-6PBPM4") from the persisted
 * ticketCode or Firestore document ID so every chat is uniquely categorized.
 */
export const formatTicketCode = (ticket) => {
  if (!ticket) return "TKT-SUPPORT";
  if (typeof ticket.ticketCode === "string" && ticket.ticketCode.trim()) {
    return ticket.ticketCode.trim().toUpperCase();
  }
  const rawId = String(ticket.id || "").trim();
  if (!rawId) return "TKT-SUPPORT";
  return `TKT-${rawId.slice(0, 6).toUpperCase()}`;
};

const getTicketTimestampMs = (ticket) => {
  const source = ticket?.updatedAt || ticket?.createdAt;
  if (!source) return 0;
  if (typeof source.toDate === "function") return source.toDate().getTime();
  if (typeof source._seconds === "number") return source._seconds * 1000;
  const parsed = new Date(source).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

/**
 * Groups support tickets into Parent Issue Type folders containing Child Chats
 * categorized by Ticket ID, keeping active/open conversations first.
 */
export const groupTicketsByIssueType = (tickets = []) => {
  const groupsMap = new Map();

  tickets.forEach((ticket) => {
    const issueType = (ticket?.category || "General Question").trim() || "General Question";
    if (!groupsMap.has(issueType)) {
      groupsMap.set(issueType, {
        issueType,
        tickets: [],
        openCount: 0,
        closedCount: 0,
        latestTimestamp: 0,
      });
    }

    const group = groupsMap.get(issueType);
    const enriched = {
      ...ticket,
      ticketCode: formatTicketCode(ticket),
    };
    group.tickets.push(enriched);

    if (isSupportTicketClosed(ticket?.status)) {
      group.closedCount += 1;
    } else {
      group.openCount += 1;
    }

    const ts = getTicketTimestampMs(ticket);
    if (ts > group.latestTimestamp) {
      group.latestTimestamp = ts;
    }
  });

  const groups = Array.from(groupsMap.values()).map((group) => {
    const sortedChildren = [...group.tickets].sort((a, b) => {
      const aClosed = isSupportTicketClosed(a.status) ? 1 : 0;
      const bClosed = isSupportTicketClosed(b.status) ? 1 : 0;
      if (aClosed !== bClosed) return aClosed - bClosed;
      return getTicketTimestampMs(b) - getTicketTimestampMs(a);
    });

    return {
      ...group,
      totalCount: sortedChildren.length,
      tickets: sortedChildren,
    };
  });

  return groups.sort((a, b) => {
    if ((b.openCount > 0) !== (a.openCount > 0)) {
      return b.openCount > 0 ? 1 : -1;
    }
    return b.latestTimestamp - a.latestTimestamp;
  });
};
