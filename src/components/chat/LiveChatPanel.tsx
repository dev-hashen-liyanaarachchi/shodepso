"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Send,
  ShieldAlert,
  Store,
  User,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useMarketplace } from "@/context/MarketplaceContext";
import {
  ChatMessage,
  Conversation,
  ConversationStatus,
  ConversationType,
} from "@/types/marketplace";
import { cn, formatLKR } from "@/lib/utils";

interface LiveChatPanelProps {
  mode: "customer" | "vendor" | "admin";
  vendorId?: string;
  initialConversationId?: string | null;
  initialProductId?: string | null;
}

interface ProductCardPayload {
  id: string;
  title: string;
  price: number;
  image: string;
  slug: string;
  sku?: string;
}

const PRODUCT_CARD_REGEX = /^\[\[PRODUCT_CARD:(\{[\s\S]*?\})\]\]\n?([\s\S]*)$/;

function encodeProductCardMessage(
  card: ProductCardPayload,
  text?: string
): string {
  const header = `[[PRODUCT_CARD:${JSON.stringify(card)}]]`;
  return text?.trim() ? `${header}\n${text.trim()}` : header;
}

function parseMessageBody(raw: string): {
  card: ProductCardPayload | null;
  text: string;
} {
  const match = raw.match(PRODUCT_CARD_REGEX);
  if (!match) return { card: null, text: raw };
  try {
    const parsed = JSON.parse(match[1]) as ProductCardPayload;
    if (parsed && parsed.title && parsed.slug) {
      return { card: parsed, text: (match[2] || "").trim() };
    }
  } catch {
    // fallback to plain text
  }
  return { card: null, text: raw };
}

function formatLastMessagePreview(raw: string): string {
  if (!raw) return "Start chatting...";
  if (raw.startsWith("[[PRODUCT_CARD:")) {
    const { card, text } = parseMessageBody(raw);
    if (text) return text;
    if (card?.title) return `Product: ${card.title}`;
    return "Shared a product";
  }
  return raw;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapConversation(row: any): Conversation {
  return {
    id: String(row.id),
    conversationType: row.conversation_type as ConversationType,
    customerId: String(row.customer_id),
    customerName: String(row.customer_name || "Customer"),
    customerEmail: String(row.customer_email || ""),
    vendorId: row.vendor_id ? String(row.vendor_id) : null,
    vendorName: row.vendor_name ? String(row.vendor_name) : null,
    subject: String(row.subject || "General Inquiry"),
    orderNumber: row.order_number ? String(row.order_number) : null,
    status: (row.status as ConversationStatus) || "open",
    lastMessage: String(row.last_message || ""),
    lastMessageAt: String(row.last_message_at || row.created_at || ""),
    createdAt: String(row.created_at || ""),
  };
}

function mapMessage(row: any): ChatMessage {
  return {
    id: String(row.id),
    conversationId: String(row.conversation_id),
    senderId: String(row.sender_id),
    senderRole: row.sender_role as ChatMessage["senderRole"],
    senderName: String(row.sender_name || "User"),
    body: String(row.body || ""),
    deliveredAt: row.delivered_at ? String(row.delivered_at) : String(row.created_at || ""),
    readAt: row.read_at ? String(row.read_at) : null,
    createdAt: String(row.created_at || ""),
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function formatTime(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-LK", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatClock(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-LK", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function LiveChatPanel({
  mode,
  vendorId,
  initialConversationId,
  initialProductId,
}: LiveChatPanelProps) {
  const supabase = useMemo(() => createClient(), []);
  const {
    currentUser,
    vendors,
    products,
    notify,
    startAdminComplaint,
    startAdminVendorChat,
    orders,
    unreadByConversation,
    markConversationRead,
  } = useMarketplace();

  const myRole: ChatMessage["senderRole"] =
    mode === "admin" ? "admin" : mode === "vendor" ? "vendor" : "customer";

  const [attachedProductId, setAttachedProductId] = useState<string | null>(
    initialProductId || null
  );

  useEffect(() => {
    if (initialProductId) {
      setAttachedProductId(initialProductId);
    }
  }, [initialProductId]);

  const attachedProduct = useMemo(
    () =>
      attachedProductId
        ? products.find((p) => p.id === attachedProductId) || null
        : null,
    [attachedProductId, products]
  );

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialConversationId || null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  const [filter, setFilter] = useState<
    "all" | "vendor_chat" | "admin_complaint" | "admin_vendor_chat"
  >(mode === "admin" ? "all" : "all");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);

  // New Admin Complaint modal (Customer mode)
  const [complaintOpen, setComplaintOpen] = useState(false);
  const [complaintSubject, setComplaintSubject] = useState("");
  const [complaintOrderNo, setComplaintOrderNo] = useState("");
  const [complaintBody, setComplaintBody] = useState("");
  const [submittingComplaint, setSubmittingComplaint] = useState(false);

  // New Direct Admin <-> Seller Chat modal (Admin & Vendor modes)
  const [directModalOpen, setDirectModalOpen] = useState(false);
  const [directVendorId, setDirectVendorId] = useState(vendorId || "");
  const [directSubject, setDirectSubject] = useState("");
  const [directOrderNo, setDirectOrderNo] = useState("");
  const [directBody, setDirectBody] = useState("");
  const [submittingDirect, setSubmittingDirect] = useState(false);

  // Scroll ONLY inside the chat feed container — never jumps the outer browser page!
  const feedContainerRef = useRef<HTMLDivElement | null>(null);
  const selectedIdRef = useRef<string | null>(selectedId);
  selectedIdRef.current = selectedId;

  const scrollFeedToBottom = useCallback((instant = false) => {
    const el = feedContainerRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTo({
        top: el.scrollHeight,
        behavior: instant ? "auto" : "smooth",
      });
    });
  }, []);

  useEffect(() => {
    if (initialConversationId) {
      setSelectedId(initialConversationId);
    }
  }, [initialConversationId]);

  const loadConversations = useCallback(async () => {
    if (!currentUser) return;
    setLoadingList(true);
    try {
      let query = supabase
        .from("conversations")
        .select("*")
        .order("last_message_at", { ascending: false });

      if (mode === "customer") {
        query = query
          .eq("customer_id", currentUser.id)
          .neq("conversation_type", "admin_vendor_chat");
      } else if (mode === "vendor" && vendorId) {
        query = query
          .eq("vendor_id", vendorId)
          .in("conversation_type", ["vendor_chat", "admin_vendor_chat"]);
      }

      const { data, error } = await query;
      if (!error && data) {
        const mapped = data.map(mapConversation);
        setConversations(mapped);
        if (
          !selectedIdRef.current &&
          mapped.length > 0 &&
          !initialConversationId
        ) {
          if (typeof window !== "undefined" && window.innerWidth >= 1024) {
            setSelectedId(mapped[0].id);
          }
        }
      }
    } finally {
      setLoadingList(false);
    }
  }, [supabase, currentUser, mode, vendorId, initialConversationId]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  // Load messages for selected conversation and immediately mark incoming as Seen
  const loadMessages = useCallback(
    async (convId: string) => {
      setLoadingMsgs(true);
      try {
        const { data, error } = await supabase
          .from("messages")
          .select("*")
          .eq("conversation_id", convId)
          .order("created_at", { ascending: true });

        if (!error && data) {
          const mapped = data.map(mapMessage);
          setMessages(mapped);
          scrollFeedToBottom(true);

          // Mark unread incoming messages in this thread as Seen
          if (
            currentUser &&
            mapped.some((m) => m.senderId !== currentUser.id && !m.readAt)
          ) {
            void markConversationRead(convId);
          }
        }
      } finally {
        setLoadingMsgs(false);
      }
    },
    [supabase, currentUser, markConversationRead, scrollFeedToBottom]
  );

  useEffect(() => {
    if (selectedId) {
      void loadMessages(selectedId);
    } else {
      setMessages([]);
    }
  }, [selectedId, loadMessages]);

  // Real-time subscription for INSERT (new messages) & UPDATE (WhatsApp Seen ticks!)
  useEffect(() => {
    if (!currentUser) return;

    const channel = supabase
      .channel(`shodepso-chat-panel-${mode}-${currentUser.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const incoming = mapMessage(payload.new);
          const activeId = selectedIdRef.current;

          if (incoming.conversationId === activeId) {
            setMessages((prev) => {
              if (prev.some((m) => m.id === incoming.id)) return prev;
              // Replace matching optimistic message if same sender & body
              const optIdx = prev.findIndex(
                (m) =>
                  m.id.startsWith("opt-") &&
                  m.senderId === incoming.senderId &&
                  m.body === incoming.body
              );
              if (optIdx >= 0) {
                const copy = [...prev];
                copy[optIdx] = incoming;
                return copy;
              }
              return [...prev, incoming];
            });
            scrollFeedToBottom(false);

            // If message is from the other person and we are viewing this thread, mark Seen immediately!
            if (incoming.senderId !== currentUser.id) {
              void markConversationRead(activeId);
            }
          }

          setConversations((prev) => {
            const exists = prev.some((c) => c.id === incoming.conversationId);
            if (!exists) {
              void loadConversations();
              return prev;
            }
            return prev
              .map((c) =>
                c.id === incoming.conversationId
                  ? {
                      ...c,
                      lastMessage: incoming.body.slice(0, 160),
                      lastMessageAt: incoming.createdAt,
                    }
                  : c
              )
              .sort(
                (a, b) =>
                  new Date(b.lastMessageAt).getTime() -
                  new Date(a.lastMessageAt).getTime()
              );
          });
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages" },
        (payload) => {
          const updated = mapMessage(payload.new);
          if (updated.conversationId === selectedIdRef.current) {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === updated.id
                  ? {
                      ...m,
                      deliveredAt: updated.deliveredAt,
                      readAt: updated.readAt,
                    }
                  : m
              )
            );
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "conversations" },
        () => {
          void loadConversations();
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [
    supabase,
    currentUser,
    mode,
    loadConversations,
    markConversationRead,
    scrollFeedToBottom,
  ]);

  const filteredConversations = useMemo(() => {
    if (filter === "all") return conversations;
    return conversations.filter((c) => c.conversationType === filter);
  }, [conversations, filter]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === selectedId) || null,
    [conversations, selectedId]
  );

  const sendPayload = async (bodyText: string) => {
    if (!currentUser || !activeConversation || !bodyText.trim() || sending)
      return;

    const senderRole: ChatMessage["senderRole"] =
      mode === "admin" ? "admin" : mode === "vendor" ? "vendor" : "customer";
    const senderName =
      mode === "admin"
        ? "SHODEPSO Admin Support"
        : mode === "vendor"
        ? activeConversation.vendorName || currentUser.name
        : currentUser.name;

    const optId = `opt-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const optimisticMsg: ChatMessage = {
      id: optId,
      conversationId: activeConversation.id,
      senderId: currentUser.id,
      senderRole,
      senderName,
      body: bodyText,
      deliveredAt: null,
      readAt: null,
      createdAt: nowIso,
    };

    // Instant UI append + smooth inner-feed scroll only (ZERO outer page jump!)
    setMessages((prev) => [...prev, optimisticMsg]);
    setSending(true);
    scrollFeedToBottom(false);

    const { data: inserted, error } = await supabase
      .from("messages")
      .insert({
        conversation_id: activeConversation.id,
        sender_id: currentUser.id,
        sender_role: senderRole,
        sender_name: senderName,
        body: bodyText,
      })
      .select("*")
      .single();

    setSending(false);

    if (error || !inserted) {
      setMessages((prev) => prev.filter((m) => m.id !== optId));
      notify(error?.message || "Failed to send message", "warning");
      return false;
    }

    const mapped = mapMessage(inserted);
    setMessages((prev) => {
      const withoutOpt = prev.filter((m) => m.id !== optId);
      return withoutOpt.some((m) => m.id === mapped.id)
        ? withoutOpt
        : [...withoutOpt, mapped];
    });
    setConversations((prev) =>
      prev
        .map((c) =>
          c.id === activeConversation.id
            ? {
                ...c,
                lastMessage: bodyText.slice(0, 160),
                lastMessageAt: mapped.createdAt,
              }
            : c
        )
        .sort(
          (a, b) =>
            new Date(b.lastMessageAt).getTime() -
            new Date(a.lastMessageAt).getTime()
        )
    );
    scrollFeedToBottom(false);
    return true;
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !activeConversation || !draft.trim() || sending) return;

    const plainDraft = draft.trim();
    const shouldAttachCard =
      mode === "customer" &&
      attachedProduct &&
      activeConversation.vendorId === attachedProduct.vendorId;

    const finalBody = shouldAttachCard
      ? encodeProductCardMessage(
          {
            id: attachedProduct.id,
            title: attachedProduct.title,
            price: attachedProduct.price,
            image: attachedProduct.images[0] || "",
            slug: attachedProduct.slug,
            sku: attachedProduct.sku,
          },
          plainDraft
        )
      : plainDraft;

    setDraft("");
    if (shouldAttachCard) {
      setAttachedProductId(null);
    }

    const ok = await sendPayload(finalBody);
    if (ok === false) {
      setDraft(plainDraft);
    }
  };

  const handleSendProductCardOnly = async () => {
    if (!attachedProduct || !activeConversation || sending) return;
    const cardBody = encodeProductCardMessage(
      {
        id: attachedProduct.id,
        title: attachedProduct.title,
        price: attachedProduct.price,
        image: attachedProduct.images[0] || "",
        slug: attachedProduct.slug,
        sku: attachedProduct.sku,
      },
      `Hi, I would like to ask about "${attachedProduct.title}".`
    );
    setAttachedProductId(null);
    await sendPayload(cardBody);
  };

  const handleUpdateStatus = async (status: ConversationStatus) => {
    if (!activeConversation) return;
    const { error } = await supabase
      .from("conversations")
      .update({ status })
      .eq("id", activeConversation.id);

    if (error) {
      notify(error.message, "warning");
      return;
    }

    setConversations((prev) =>
      prev.map((c) => (c.id === activeConversation.id ? { ...c, status } : c))
    );
    notify(`Conversation marked ${status.toUpperCase()}`, "success");
  };

  const handleCreateComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintSubject.trim() || !complaintBody.trim() || submittingComplaint)
      return;
    setSubmittingComplaint(true);
    const newId = await startAdminComplaint({
      subject: complaintSubject,
      orderNumber: complaintOrderNo || undefined,
      initialMessage: complaintBody,
    });
    setSubmittingComplaint(false);
    if (newId) {
      setComplaintOpen(false);
      setComplaintSubject("");
      setComplaintOrderNo("");
      setComplaintBody("");
      setFilter("all");
      await loadConversations();
      setSelectedId(newId);
    }
  };

  const handleCreateDirectChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directSubject.trim() || !directBody.trim() || submittingDirect) return;

    const targetId = mode === "vendor" ? vendorId || "" : directVendorId;
    const targetStore = vendors.find((v) => v.id === targetId);
    if (!targetStore) {
      notify("Please select a seller store.", "warning");
      return;
    }

    setSubmittingDirect(true);
    const newId = await startAdminVendorChat({
      vendorId: targetStore.id,
      vendorName: targetStore.storeName,
      subject: directSubject,
      orderNumber: directOrderNo || undefined,
      initialMessage: directBody,
      initiatedBy: mode === "admin" ? "admin" : "vendor",
    });
    setSubmittingDirect(false);

    if (newId) {
      setDirectModalOpen(false);
      setDirectSubject("");
      setDirectOrderNo("");
      setDirectBody("");
      setFilter("all");
      await loadConversations();
      setSelectedId(newId);
    }
  };

  const myOrdersForSelect = useMemo(() => {
    if (!currentUser) return [];
    return orders.filter(
      (o) =>
        o.customerId === currentUser.id ||
        o.customerEmail.toLowerCase() === currentUser.email.toLowerCase()
    );
  }, [orders, currentUser]);

  const totalUnreadInList = useMemo(
    () =>
      conversations.reduce(
        (sum, c) => sum + (unreadByConversation[c.id] || 0),
        0
      ),
    [conversations, unreadByConversation]
  );

  return (
    <div className="w-full max-w-full rounded-2xl sm:rounded-3xl bg-white border border-slate-200/80 shadow-sm overflow-hidden flex flex-col lg:flex-row h-[calc(100dvh-215px)] min-h-[460px] max-h-[700px] lg:h-[660px]">
      {/* Left Pane: Conversation List */}
      <div
        className={cn(
          "w-full lg:w-[320px] xl:w-[350px] shrink-0 min-w-0 h-full border-b lg:border-b-0 lg:border-r border-slate-100 flex flex-col bg-[#F9FCFF]",
          selectedId ? "hidden lg:flex" : "flex"
        )}
      >
        <div className="p-4 border-b border-slate-100 bg-white space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-[#091322] flex items-center gap-1.5">
                {mode === "admin" ? (
                  <ShieldAlert className="w-4 h-4 text-[#22A8E3] shrink-0" />
                ) : (
                  <MessageSquare className="w-4 h-4 text-[#22A8E3] shrink-0" />
                )}
                <span className="truncate">
                  {mode === "admin"
                    ? "Complaints & Support Desk"
                    : mode === "vendor"
                    ? "Customer Store Inbox"
                    : "My Messages & Complaints"}
                </span>
                {totalUnreadInList > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#22A8E3] text-white text-[10px] font-extrabold shrink-0">
                    {totalUnreadInList}
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-slate-500">
                Real-time Live Chat • Seen &amp; Delivered Receipts
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadConversations()}
              title="Refresh chats"
              className="p-2 rounded-xl bg-[#EFF8FD] hover:bg-[#dff2fc] text-[#0E89C2] cursor-pointer shrink-0"
            >
              <RefreshCw
                className={cn("w-3.5 h-3.5", loadingList && "animate-spin")}
              />
            </button>
          </div>

          {mode === "customer" && (
            <button
              type="button"
              onClick={() => setComplaintOpen(true)}
              className="w-full py-2.5 px-3 rounded-xl bg-[#091322] hover:bg-[#10203a] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#38BDF8]" />
              Submit Complaint / Chat with Admin
            </button>
          )}

          {mode === "admin" && (
            <button
              type="button"
              onClick={() => {
                setDirectVendorId(vendors[0]?.id || "");
                setDirectModalOpen(true);
              }}
              className="w-full py-2.5 px-3 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Store className="w-3.5 h-3.5" />
              + Message Seller Store
            </button>
          )}

          {mode === "vendor" && (
            <button
              type="button"
              onClick={() => {
                setDirectVendorId(vendorId || "");
                setDirectModalOpen(true);
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-[#091322] hover:bg-[#10203a] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#38BDF8]" />
              Message SHODEPSO Admin
            </button>
          )}

          <div
            className={cn(
              "grid gap-1 p-1 rounded-xl bg-slate-100 text-[11px] font-bold",
              mode === "admin" ? "grid-cols-4" : "grid-cols-3"
            )}
          >
            {(mode === "admin"
              ? ([
                  ["all", "All"],
                  ["admin_complaint", "Complaints"],
                  ["admin_vendor_chat", "Sellers"],
                  ["vendor_chat", "Orders"],
                ] as const)
              : mode === "vendor"
              ? ([
                  ["all", "All"],
                  ["vendor_chat", "Customers"],
                  ["admin_vendor_chat", "Admin"],
                ] as const)
              : ([
                  ["all", "All"],
                  ["vendor_chat", "Stores"],
                  ["admin_complaint", "Admin"],
                ] as const)
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={cn(
                  "py-1.5 rounded-lg transition-all cursor-pointer truncate px-1",
                  filter === key
                    ? "bg-white text-[#091322] shadow-xs"
                    : "text-slate-500 hover:text-[#091322]"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden divide-y divide-slate-100">
          {loadingList && conversations.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              Loading conversations...
            </div>
          ) : filteredConversations.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <MessageSquare className="w-8 h-8 text-[#22A8E3]/50 mx-auto" />
              <p className="text-xs font-bold text-[#091322]">
                No conversations yet
              </p>
              <p className="text-[11px] text-slate-500">
                {mode === "customer"
                  ? "Message any seller store from a product or order page, or submit a complaint to Admin."
                  : mode === "vendor"
                  ? "When buyers message your store or request an emergency cancellation, chats appear here instantly."
                  : "Customer complaints and support tickets will appear here in real time."}
              </p>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isSelected = conv.id === selectedId;
              const isComplaint = conv.conversationType === "admin_complaint";
              const isAdminVendor =
                conv.conversationType === "admin_vendor_chat";
              const unreadCount = unreadByConversation[conv.id] || 0;
              const title =
                mode === "customer"
                  ? isComplaint
                    ? "SHODEPSO Admin Support"
                    : conv.vendorName || "Seller Store"
                  : mode === "vendor"
                  ? isAdminVendor
                    ? "SHODEPSO Admin (Official)"
                    : conv.customerName
                  : isAdminVendor
                  ? `${conv.vendorName || "Seller Store"} (Direct)`
                  : conv.customerName;

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setSelectedId(conv.id)}
                  className={cn(
                    "w-full text-left p-3.5 transition-colors cursor-pointer space-y-1.5 min-w-0",
                    isSelected
                      ? "bg-[#EFF8FD] border-l-4 border-[#22A8E3]"
                      : unreadCount > 0
                      ? "bg-[#F2FAFF] hover:bg-[#E7F5FE] border-l-4 border-emerald-400"
                      : "hover:bg-white"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#091322] truncate min-w-0">
                      {isComplaint || (mode === "vendor" && isAdminVendor) ? (
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      ) : (
                        <Store className="w-3.5 h-3.5 text-[#22A8E3] shrink-0" />
                      )}
                      <span className="truncate">{title}</span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {unreadCount > 0 && (
                        <span className="min-w-[20px] h-[20px] px-1.5 rounded-full bg-emerald-500 text-white text-[10px] font-extrabold flex items-center justify-center shadow-xs">
                          {unreadCount}
                        </span>
                      )}
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase",
                          conv.status === "open"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-200 text-slate-600"
                        )}
                      >
                        {conv.status}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] font-bold text-[#0E89C2] truncate">
                    {conv.subject}
                  </p>

                  {conv.orderNumber && (
                    <span className="inline-block px-2 py-0.5 rounded-md bg-[#091322]/5 text-[#091322] text-[10px] font-bold">
                      Order {conv.orderNumber}
                    </span>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5 min-w-0">
                    <p
                      className={cn(
                        "text-[11px] truncate min-w-0",
                        unreadCount > 0
                          ? "font-extrabold text-[#091322]"
                          : "text-slate-500"
                      )}
                    >
                      {formatLastMessagePreview(conv.lastMessage)}
                    </p>
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {formatTime(conv.lastMessageAt)}
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right Pane: Active Thread (strict min-w-0 & inner scroll so page NEVER jumps or overflows!) */}
      <div
        className={cn(
          "flex-1 min-w-0 h-full flex flex-col bg-white overflow-hidden",
          selectedId ? "flex" : "hidden lg:flex"
        )}
      >
        {!activeConversation ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#EFF8FD] flex items-center justify-center">
              <MessageSquare className="w-7 h-7 text-[#22A8E3]" />
            </div>
            <h3 className="text-base font-extrabold text-[#091322]">
              Select a conversation to start chatting
            </h3>
            <p className="text-xs text-slate-500 max-w-sm">
              All messages sync live with instant Delivered &amp; Seen receipts
              so customers, verified sellers, and SHODEPSO Admin stay connected.
            </p>
            {mode === "customer" && (
              <button
                type="button"
                onClick={() => setComplaintOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer"
              >
                <Plus className="w-4 h-4" /> New Complaint to Admin
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Thread Header */}
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 bg-[#091322] text-white flex items-center justify-between gap-3 shrink-0 min-w-0">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="lg:hidden p-1.5 rounded-lg bg-white/10 text-white cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap min-w-0">
                    <h3 className="text-sm font-extrabold truncate">
                      {mode === "customer"
                        ? activeConversation.conversationType ===
                          "admin_complaint"
                          ? "SHODEPSO Admin Support"
                          : activeConversation.vendorName || "Seller Store"
                        : mode === "vendor"
                        ? activeConversation.conversationType ===
                          "admin_vendor_chat"
                          ? "SHODEPSO Admin (Official Direct Chat)"
                          : `${activeConversation.customerName} (${activeConversation.customerEmail})`
                        : activeConversation.conversationType ===
                          "admin_vendor_chat"
                        ? `Direct Store Chat: ${activeConversation.vendorName || "Seller Store"}`
                        : `${activeConversation.customerName} (${activeConversation.customerEmail})`}
                    </h3>
                    {activeConversation.orderNumber && (
                      <span className="px-2 py-0.5 rounded-full bg-[#22A8E3]/25 text-[#38BDF8] text-[10px] font-extrabold shrink-0">
                        {activeConversation.orderNumber}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-sky-200/80 truncate">
                    {activeConversation.subject}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {activeConversation.status === "open" ? (
                  <button
                    type="button"
                    onClick={() => void handleUpdateStatus("resolved")}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[11px] font-extrabold cursor-pointer whitespace-nowrap"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleUpdateStatus("open")}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-sky-200 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    Re-open
                  </button>
                )}
              </div>
            </div>

            {/* Messages Feed (ONLY this container scrolls!) */}
            <div
              ref={feedContainerRef}
              className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 sm:p-5 space-y-3 bg-[#F7FBFE]"
            >
              {loadingMsgs ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  Loading messages...
                </div>
              ) : messages.length === 0 ? (
                <div className="py-12 text-center space-y-1">
                  <p className="text-xs font-bold text-[#091322]">
                    No messages yet in this thread
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Type your message below to begin!
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  // Role-accurate alignment: outgoing ALWAYS matches active portal role (customer / vendor / admin)
                  const isMine = msg.senderRole === myRole;
                  const isOptimistic = msg.id.startsWith("opt-");
                  const isSeen = Boolean(msg.readAt);
                  const isDelivered = !isOptimistic && Boolean(msg.deliveredAt || msg.createdAt);
                  const roleLabel =
                    msg.senderRole === "admin"
                      ? "SHODEPSO Admin"
                      : msg.senderRole === "vendor"
                      ? "Seller Store"
                      : "Customer";

                  return (
                    <div
                      key={msg.id}
                      className={cn(
                        "flex flex-col max-w-[86%] sm:max-w-[76%] min-w-0",
                        isMine ? "ml-auto items-end" : "mr-auto items-start"
                      )}
                    >
                      <div className="flex items-center gap-1.5 mb-1 px-1">
                        <span className="text-[10px] font-extrabold text-slate-600 inline-flex items-center gap-1">
                          {msg.senderRole === "admin" ? (
                            <ShieldAlert className="w-3 h-3 text-rose-500" />
                          ) : msg.senderRole === "vendor" ? (
                            <Store className="w-3 h-3 text-[#0E89C2]" />
                          ) : (
                            <User className="w-3 h-3 text-slate-400" />
                          )}
                          {msg.senderName}
                        </span>
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600 uppercase">
                          {roleLabel}
                        </span>
                      </div>

                      {(() => {
                        const { card, text } = parseMessageBody(msg.body);
                        return (
                          <div
                            className={cn(
                              "px-4 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] shadow-xs max-w-full space-y-2",
                              isMine
                                ? "shodepso-cyan-gradient text-white rounded-br-sm"
                                : msg.senderRole === "admin"
                                ? "bg-[#091322] text-white rounded-bl-sm"
                                : "bg-white border border-slate-200/80 text-[#091322] rounded-bl-sm"
                            )}
                          >
                            {card && (
                              <Link
                                href={`/product/${card.slug}`}
                                className={cn(
                                  "flex items-center gap-3 p-2.5 rounded-xl border transition-all",
                                  isMine || msg.senderRole === "admin"
                                    ? "bg-white/95 border-white/40 text-[#091322] hover:bg-white"
                                    : "bg-[#F7FBFE] border-[#22A8E3]/25 text-[#091322] hover:border-[#22A8E3]"
                                )}
                              >
                                <img
                                  src={card.image || "/shodepso-logo.png"}
                                  alt={card.title}
                                  className="w-12 h-12 rounded-lg object-cover bg-white shrink-0 border border-slate-100"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-[11px] font-extrabold text-[#091322] line-clamp-2 leading-snug">
                                    {card.title}
                                  </p>
                                  <div className="flex items-center justify-between gap-2 mt-1">
                                    <span className="text-xs font-extrabold text-[#0E89C2] tabular-nums">
                                      {formatLKR(card.price)}
                                    </span>
                                    <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-slate-500">
                                      View <ExternalLink className="w-2.5 h-2.5" />
                                    </span>
                                  </div>
                                </div>
                              </Link>
                            )}
                            {text && <p>{text}</p>}
                            <div
                              className={cn(
                                "flex items-center justify-end gap-1 mt-1 text-[10px]",
                                isMine
                                  ? "text-white/80"
                                  : msg.senderRole === "admin"
                                  ? "text-sky-200/70"
                                  : "text-slate-400"
                              )}
                            >
                              <span>{formatClock(msg.createdAt)}</span>
                              {isMine && (
                                <span
                                  title={
                                    isOptimistic
                                      ? "Sending..."
                                      : isSeen
                                      ? `Seen at ${formatTime(msg.readAt)}`
                                      : "Delivered"
                                  }
                                  className="inline-flex items-center gap-0.5 ml-0.5"
                                >
                                  {isOptimistic ? (
                                    <Clock className="w-3 h-3 opacity-70" />
                                  ) : isSeen ? (
                                    <>
                                      <CheckCheck className="w-3.5 h-3.5 text-[#091322] bg-white/95 rounded-full p-0.5" />
                                      <span className="text-[9px] font-extrabold text-white">
                                        Seen
                                      </span>
                                    </>
                                  ) : isDelivered ? (
                                    <CheckCheck className="w-3.5 h-3.5 text-white/75" />
                                  ) : (
                                    <Check className="w-3 h-3 text-white/70" />
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  );
                })
              )}
            </div>

            {/* Daraz / Shopee Style Attached Product Context Banner */}
            {mode === "customer" &&
              attachedProduct &&
              activeConversation.vendorId === attachedProduct.vendorId && (
                <div className="px-3.5 py-2.5 border-t border-[#22A8E3]/25 bg-[#EFF8FD] flex items-center justify-between gap-3 shrink-0 min-w-0">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <img
                      src={attachedProduct.images[0] || "/shodepso-logo.png"}
                      alt={attachedProduct.title}
                      className="w-11 h-11 rounded-xl object-cover bg-white border border-[#22A8E3]/30 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold uppercase text-[#0E89C2] flex items-center gap-1">
                        <Package className="w-3 h-3 shrink-0" />
                        Asking about this product
                      </p>
                      <p className="text-xs font-extrabold text-[#091322] truncate">
                        {attachedProduct.title}
                      </p>
                      <p className="text-[11px] font-extrabold text-[#0E89C2] tabular-nums">
                        {formatLKR(attachedProduct.price)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void handleSendProductCardOnly()}
                      className="px-3 py-1.5 rounded-xl bg-[#091322] hover:bg-[#22A8E3] text-white text-[11px] font-extrabold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      Send Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setAttachedProductId(null)}
                      className="p-1.5 rounded-lg hover:bg-white/70 text-slate-500 cursor-pointer"
                      title="Dismiss product card"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

            {/* Composer */}
            <form
              onSubmit={handleSendMessage}
              className="p-3 sm:p-3.5 border-t border-slate-100 bg-white flex items-center gap-2 shrink-0 min-w-0"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                disabled={activeConversation.status === "closed"}
                placeholder={
                  activeConversation.status === "closed"
                    ? "This thread is closed."
                    : "Write a message..."
                }
                className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-[#F7FBFE] px-4 py-2.5 text-xs font-medium text-[#091322] focus:outline-none focus:border-[#22A8E3]"
              />
              <button
                type="submit"
                disabled={
                  !draft.trim() || sending || activeConversation.status === "closed"
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </form>
          </>
        )}
      </div>

      {/* New Admin Complaint Modal */}
      {complaintOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => !submittingComplaint && setComplaintOpen(false)}
          />
          <form
            onSubmit={handleCreateComplaint}
            className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/25 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-500" />
                Submit Complaint to SHODEPSO Admin
              </h3>
              <button
                type="button"
                onClick={() => setComplaintOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Report an issue with an order, store, delivery, or payment. Our
              Admin team will chat with you directly here.
            </p>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Subject *
              </label>
              <input
                required
                value={complaintSubject}
                onChange={(e) => setComplaintSubject(e.target.value)}
                placeholder="e.g., Seller not responding / Wrong item / Payment issue"
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2.5 text-xs font-medium focus:outline-none focus:border-[#22A8E3]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Related Order # (Optional)
              </label>
              {myOrdersForSelect.length > 0 ? (
                <select
                  value={complaintOrderNo}
                  onChange={(e) => setComplaintOrderNo(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2.5 text-xs font-medium focus:outline-none focus:border-[#22A8E3]"
                >
                  <option value="">-- General / No Specific Order --</option>
                  {myOrdersForSelect.map((o) => (
                    <option key={o.id} value={o.orderNumber}>
                      {o.orderNumber} ({o.items.length} item(s))
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  value={complaintOrderNo}
                  onChange={(e) => setComplaintOrderNo(e.target.value)}
                  placeholder="e.g., SHD-2026-1234"
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2.5 text-xs font-medium focus:outline-none focus:border-[#22A8E3]"
                />
              )}
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Complaint Details *
              </label>
              <textarea
                required
                rows={4}
                value={complaintBody}
                onChange={(e) => setComplaintBody(e.target.value)}
                placeholder="Describe your issue clearly so SHODEPSO Admin can resolve it quickly..."
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] p-3 text-xs font-medium focus:outline-none focus:border-[#22A8E3]"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={submittingComplaint}
                className="flex-1 py-2.5 rounded-xl bg-[#091322] hover:bg-[#10203a] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {submittingComplaint ? "Submitting..." : "Send to Admin"}
              </button>
              <button
                type="button"
                onClick={() => setComplaintOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-xs font-bold text-[#091322] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Direct Admin <-> Seller Chat Modal */}
      {directModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#091322]/65 backdrop-blur-sm"
            onClick={() => !submittingDirect && setDirectModalOpen(false)}
          />
          <form
            onSubmit={handleCreateDirectChat}
            className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-[#22A8E3]/25 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#091322] flex items-center gap-2">
                {mode === "admin" ? (
                  <>
                    <Store className="w-4 h-4 text-[#22A8E3]" />
                    Direct Message to Seller Store
                  </>
                ) : (
                  <>
                    <ShieldAlert className="w-4 h-4 text-[#22A8E3]" />
                    Message SHODEPSO Admin
                  </>
                )}
              </h3>
              <button
                type="button"
                onClick={() => setDirectModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              {mode === "admin"
                ? "Private direct channel between SHODEPSO Admin and the selected Seller Store (hidden from customers)."
                : "Private direct channel with SHODEPSO Admin for store name changes, order disputes, or support."}
            </p>

            {mode === "admin" && (
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">
                  Select Seller Store *
                </label>
                <select
                  required
                  value={directVendorId}
                  onChange={(e) => setDirectVendorId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2.5 text-xs font-bold text-[#091322] focus:outline-none focus:border-[#22A8E3]"
                >
                  <option value="">-- Choose Store --</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.storeName} ({v.city} • {v.status})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Subject *
              </label>
              <input
                required
                value={directSubject}
                onChange={(e) => setDirectSubject(e.target.value)}
                placeholder={
                  mode === "admin"
                    ? "e.g., Order #SHD-2026-1817 Cancellation Notice"
                    : "e.g., Store Name Change Request / Order Dispute"
                }
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2.5 text-xs font-medium focus:outline-none focus:border-[#22A8E3]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Related Order # (Optional)
              </label>
              <input
                value={directOrderNo}
                onChange={(e) => setDirectOrderNo(e.target.value)}
                placeholder="e.g., SHD-2026-1817"
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] px-3 py-2.5 text-xs font-medium focus:outline-none focus:border-[#22A8E3]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Message *
              </label>
              <textarea
                required
                rows={4}
                value={directBody}
                onChange={(e) => setDirectBody(e.target.value)}
                placeholder="Write your official message..."
                className="w-full rounded-xl border border-slate-200 bg-[#F7FBFE] p-3 text-xs font-medium focus:outline-none focus:border-[#22A8E3]"
              />
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={submittingDirect}
                className="flex-1 py-2.5 rounded-xl shodepso-cyan-gradient text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {submittingDirect ? "Sending..." : "Start Direct Chat"}
              </button>
              <button
                type="button"
                onClick={() => setDirectModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 text-xs font-bold text-[#091322] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
