import { useState, useRef, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetUnreadCount,
  useListNotifications,
  useMarkAllRead,
  useMarkNotificationRead,
  getGetUnreadCountQueryKey,
  getListNotificationsQueryKey,
} from "@workspace/api-client-react";
import { Bell, CheckCheck, BellRing, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format, formatDistanceToNow } from "date-fns";

const TYPE_ICON: Record<string, string> = {
  BOOKING_NEW:       "🏋️",
  BOOKING_CANCELLED: "❌",
  BOOKING_REMINDER:  "⏰",
  PAYOUT_REQUESTED:  "⏳",
  PAYOUT_PAID:       "💰",
  PARTNER_REQUEST:   "🤝",
  PROMO_OFFER:       "🎁",
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();

  // Poll unread count every 15 s
  const countQuery = useGetUnreadCount({
    query: { refetchInterval: 15_000 },
  } as any);

  const notifQuery = useListNotifications(undefined, {
    query: { enabled: open },
  } as any);

  const markAll = useMarkAllRead();
  const markOne = useMarkNotificationRead();

  const count = countQuery.data?.count ?? 0;
  const notifications = (notifQuery.data ?? []) as Array<{
    id: string;
    type: string;
    title: string;
    body: string;
    readAt: string | null;
    createdAt: string;
  }>;

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (!panelRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const handleMarkAll = () => {
    markAll.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetUnreadCountQueryKey() });
        queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey({}) });
      },
    });
  };

  const handleMarkOne = (id: string) => {
    markOne.mutate(
      { id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetUnreadCountQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListNotificationsQueryKey({}) });
        },
      },
    );
  };

  return (
    <div className="relative" ref={panelRef}>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen((v) => !v)}
        className="relative"
        aria-label="Notifications"
      >
        {count > 0 ? (
          <BellRing className="w-5 h-5 text-primary" />
        ) : (
          <Bell className="w-5 h-5" />
        )}
        {count > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] bg-destructive text-destructive-foreground text-[10px] font-bold rounded-full flex items-center justify-center px-1 leading-none">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 max-h-[70vh] flex flex-col z-50 bg-card border rounded-xl shadow-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b bg-card">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-primary" />
              <span className="font-semibold text-sm">Notifications</span>
              {count > 0 && (
                <Badge variant="destructive" className="text-[10px] h-4 px-1">
                  {count}
                </Badge>
              )}
            </div>
            {count > 0 && (
              <button
                onClick={handleMarkAll}
                disabled={markAll.isPending}
                className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1 transition-colors"
              >
                <CheckCheck className="w-3 h-3" />
                Mark all read
              </button>
            )}
          </div>

          <div className="overflow-y-auto flex-1">
            {notifQuery.isLoading ? (
              <div className="py-10 flex items-center justify-center text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
                Loading…
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-10 text-center text-muted-foreground">
                <Bell className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">All caught up!</p>
                <p className="text-xs mt-1">No notifications yet.</p>
              </div>
            ) : (
              notifications.map((n) => {
                const isUnread = !n.readAt;
                return (
                  <button
                    key={n.id}
                    onClick={() => isUnread && handleMarkOne(n.id)}
                    className={`w-full text-left flex gap-3 px-4 py-3 border-b last:border-0 transition-colors hover:bg-muted/50 ${
                      isUnread ? "bg-primary/5" : ""
                    }`}
                  >
                    <div className="text-xl shrink-0 mt-0.5">{TYPE_ICON[n.type] ?? "🔔"}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className={`text-sm font-medium leading-tight ${isUnread ? "text-foreground" : "text-muted-foreground"}`}>
                          {n.title}
                        </span>
                        {isUnread && (
                          <span className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1" />
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed line-clamp-2">
                        {n.body}
                      </p>
                      <p className="text-[10px] text-muted-foreground/70 mt-1">
                        {formatDistanceToNow(new Date(n.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {notifications.length > 0 && (
            <div className="px-4 py-2 border-t text-[10px] text-muted-foreground bg-card">
              Showing last {notifications.length} notification{notifications.length !== 1 ? "s" : ""}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
