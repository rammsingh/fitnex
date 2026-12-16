import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useListMyFacilities } from "@workspace/api-client-react";
import {
  Calendar,
  QrCode,
  BarChart3,
  Plus,
  Trash2,
  Check,
  X,
  Camera,
  CameraOff,
  Zap,
  Users,
  Clock,
  AlertCircle,
  ChevronDown,
  Loader2,
  ScanLine,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import jsQR from "jsqr";

const BASE = import.meta.env.BASE_URL;

// ── Types ──────────────────────────────────────────────────────────────────
interface AttendanceSlot {
  id: string;
  startTime: string;
  endTime: string;
  totalCapacity: number;
  currentOccupancy: number;
  creditCost: number;
  activityName: string | null;
  isPeakHour: boolean;
  bookedCount: number;
  attendedCount: number;
  cancelledCount: number;
}

interface BulkSlotRow {
  startTime: string;
  endTime: string;
  totalCapacity: number;
  creditCost: number;
  activityName: string;
  isPeakHour: boolean;
}

// ── Fetch helpers ──────────────────────────────────────────────────────────
function useAttendance(facilityId: string | null) {
  return useQuery<{ slots: AttendanceSlot[] }>({
    queryKey: ["attendance", facilityId],
    enabled: !!facilityId,
    queryFn: async () => {
      const r = await fetch(`${BASE}api/admin/facilities/${facilityId}/attendance`, {
        credentials: "include",
      });
      if (!r.ok) throw new Error("Failed");
      return r.json();
    },
    refetchInterval: 20_000,
  });
}

function useBulkCreateSlots(facilityId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (slots: BulkSlotRow[]) => {
      const r = await fetch(`${BASE}api/admin/facilities/${facilityId}/bulk-slots`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slots }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "Failed");
      return data as { created: number };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["attendance", facilityId] });
    },
  });
}

function useScanCheckin() {
  return useMutation({
    mutationFn: async (payload: { bookingId: string; code: string }) => {
      const r = await fetch(`${BASE}api/admin/checkin/scan`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error ?? "Scan failed");
      return data as { valid: boolean; message: string };
    },
  });
}

// ── Utility ────────────────────────────────────────────────────────────────
function fmt(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    weekday: "short", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit", hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata",
  });
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    weekday: "short", month: "short", day: "numeric", timeZone: "Asia/Kolkata",
  });
}

// ── ACTIVITY PRESETS ───────────────────────────────────────────────────────
const ACTIVITIES = [
  "Morning Yoga", "Power Yoga", "Hatha Yoga",
  "Heavy Weightlifting", "Strength Training", "CrossFit",
  "Cardio Blast", "Zumba", "Pilates",
  "Open Gym", "HIIT", "Stretching & Recovery",
];

// ══════════════════════════════════════════════════════════════════════════
// QR SCANNER TAB
// ══════════════════════════════════════════════════════════════════════════
function QrScannerTab({ facilityId }: { facilityId: string | null }) {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const [active, setActive] = useState(false);
  const [manualBookingId, setManualBookingId] = useState("");
  const [manualCode, setManualCode] = useState("");
  const [lastResult, setLastResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const qc = useQueryClient();

  const scan = useScanCheckin();

  const handleScanResult = useCallback(
    async (bookingId: string, code: string) => {
      if (!facilityId) return;
      try {
        const res = await scan.mutateAsync({ bookingId, code });
        setLastResult({ ok: true, msg: res.message });
        toast({ title: "✅ Check-in successful", description: res.message });
        qc.invalidateQueries({ queryKey: ["attendance", facilityId] });
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Invalid code";
        setLastResult({ ok: false, msg });
        toast({ title: "❌ Check-in failed", description: msg, variant: "destructive" });
      }
    },
    [facilityId, scan, toast, qc],
  );

  // Camera loop
  useEffect(() => {
    if (!active) return;

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then((stream) => {
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }

        let lastScanned = "";
        let cooldown = false;

        function tick() {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || !canvas || video.readyState < 2) {
            rafRef.current = requestAnimationFrame(tick);
            return;
          }
          const ctx = canvas.getContext("2d");
          if (!ctx) { rafRef.current = requestAnimationFrame(tick); return; }

          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const qr = jsQR(imageData.data, imageData.width, imageData.height);

          if (qr && qr.data && qr.data !== lastScanned && !cooldown) {
            cooldown = true;
            lastScanned = qr.data;
            try {
              const parsed = JSON.parse(qr.data) as { bookingId: string; code: string };
              if (parsed.bookingId && parsed.code) {
                handleScanResult(parsed.bookingId, parsed.code);
              }
            } catch {
              toast({ title: "Unrecognised QR", description: "Not a Fitnex check-in code", variant: "destructive" });
            }
            setTimeout(() => { cooldown = false; lastScanned = ""; }, 3000);
          }
          rafRef.current = requestAnimationFrame(tick);
        }
        rafRef.current = requestAnimationFrame(tick);
      })
      .catch(() => {
        toast({ title: "Camera access denied", description: "Please allow camera permission and retry.", variant: "destructive" });
        setActive(false);
      });

    return () => {
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [active, handleScanResult, toast]);

  const handleManual = () => {
    if (!manualBookingId.trim() || !manualCode.trim()) return;
    handleScanResult(manualBookingId.trim(), manualCode.trim());
  };

  return (
    <div className="space-y-6">
      {/* Last scan result */}
      {lastResult && (
        <div className={`flex items-center gap-3 p-4 rounded-xl border-2 text-sm font-medium ${lastResult.ok ? "bg-green-50 border-green-400 text-green-800" : "bg-red-50 border-red-300 text-red-800"}`}>
          {lastResult.ok ? <Check className="w-5 h-5 shrink-0" /> : <X className="w-5 h-5 shrink-0" />}
          {lastResult.msg}
        </div>
      )}

      {/* Camera */}
      <Card className="border-2 border-orange-400">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <QrCode className="w-5 h-5 text-orange-600" />
            Camera Scanner
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative w-full aspect-[4/3] bg-black rounded-xl overflow-hidden">
            <video
              ref={videoRef}
              className={`w-full h-full object-cover ${active ? "" : "hidden"}`}
              muted
              playsInline
            />
            <canvas ref={canvasRef} className="hidden" />
            {!active && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-white">
                <Camera className="w-12 h-12 opacity-40" />
                <p className="text-sm opacity-60">Camera inactive</p>
              </div>
            )}
            {/* Scan overlay */}
            {active && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-48 h-48 border-4 border-orange-400 rounded-2xl opacity-80">
                  <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-orange-400 rounded-tl-xl" />
                  <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-orange-400 rounded-tr-xl" />
                  <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-orange-400 rounded-bl-xl" />
                  <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-orange-400 rounded-br-xl" />
                  <ScanLine className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 text-orange-400 animate-pulse" />
                </div>
              </div>
            )}
          </div>
          <Button
            onClick={() => setActive((v) => !v)}
            className={active ? "w-full bg-red-500 hover:bg-red-600" : "w-full bg-orange-500 hover:bg-orange-600"}
          >
            {active ? (
              <><CameraOff className="w-4 h-4 mr-2" />Stop Camera</>
            ) : (
              <><Camera className="w-4 h-4 mr-2" />Start Camera Scanner</>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Manual code entry */}
      <Card className="border border-orange-300">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <QrCode className="w-4 h-4 text-orange-500" />
            Manual Code Entry
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Booking ID</Label>
              <Input
                placeholder="Paste booking UUID"
                value={manualBookingId}
                onChange={(e) => setManualBookingId(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">6-Digit Code</Label>
              <Input
                placeholder="123456"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                maxLength={6}
              />
            </div>
          </div>
          <Button
            onClick={handleManual}
            disabled={scan.isPending || !manualBookingId || !manualCode}
            className="w-full bg-orange-500 hover:bg-orange-600"
          >
            {scan.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Check className="w-4 h-4 mr-2" />}
            Validate & Check In
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// ATTENDANCE DESK TAB
// ══════════════════════════════════════════════════════════════════════════
function AttendanceDeskTab({ facilityId }: { facilityId: string | null }) {
  const { data, isLoading } = useAttendance(facilityId);
  const slots = data?.slots ?? [];

  const now = new Date();
  const upcoming = slots.filter((s) => new Date(s.endTime) >= now);
  const past = slots.filter((s) => new Date(s.endTime) < now);

  const totalBooked = slots.reduce((a, s) => a + s.bookedCount, 0);
  const totalAttended = slots.reduce((a, s) => a + s.attendedCount, 0);
  const totalCapacity = slots.reduce((a, s) => a + s.totalCapacity, 0);

  if (!facilityId) {
    return (
      <div className="py-16 text-center text-muted-foreground">
        <Users className="w-10 h-10 mx-auto mb-3 opacity-30" />
        <p>Select a facility above to view attendance</p>
      </div>
    );
  }

  if (isLoading) {
    return <div className="py-16 flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-orange-500" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { icon: Users,   label: "Total Booked",   value: totalBooked,   color: "text-blue-600" },
          { icon: Check,   label: "Attended",        value: totalAttended, color: "text-green-600" },
          { icon: Clock,   label: "Expected Today",  value: upcoming.reduce((a, s) => a + s.bookedCount, 0), color: "text-orange-600" },
          { icon: BarChart3, label: "Total Capacity", value: totalCapacity, color: "text-gray-600" },
        ].map(({ icon: Icon, label, value, color }) => (
          <Card key={label} className="border-2 border-orange-300 bg-orange-50">
            <CardContent className="pt-4 pb-3">
              <div className={`flex items-center gap-2 ${color}`}>
                <Icon className="w-4 h-4" />
                <span className="text-xs font-medium text-muted-foreground">{label}</span>
              </div>
              <div className="text-2xl font-bold mt-1">{value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Slot list */}
      {slots.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground border border-dashed border-orange-300 rounded-xl">
          <Calendar className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>No slots yet — create them in the Schedule tab</p>
        </div>
      ) : (
        <>
          {upcoming.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-semibold text-sm uppercase tracking-wider text-orange-800">Upcoming Sessions</h3>
              {upcoming.map((s) => <SlotAttendanceRow key={s.id} slot={s} />)}
            </section>
          )}
          {past.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-semibold text-sm uppercase tracking-wider text-muted-foreground">Past Sessions</h3>
              {past.map((s) => <SlotAttendanceRow key={s.id} slot={s} dim />)}
            </section>
          )}
        </>
      )}
    </div>
  );
}

function SlotAttendanceRow({ slot, dim }: { slot: AttendanceSlot; dim?: boolean }) {
  const fillPct = slot.totalCapacity > 0 ? Math.round(((slot.bookedCount + slot.attendedCount) / slot.totalCapacity) * 100) : 0;
  const attendancePct = (slot.bookedCount + slot.attendedCount) > 0
    ? Math.round((slot.attendedCount / (slot.bookedCount + slot.attendedCount)) * 100)
    : 0;
  const isCurrent = new Date() >= new Date(slot.startTime) && new Date() <= new Date(slot.endTime);

  return (
    <Card className={`border ${dim ? "border-gray-200 opacity-70" : "border-orange-300"} ${isCurrent ? "ring-2 ring-orange-400 bg-orange-50" : ""}`}>
      <CardContent className="pt-4 pb-3 space-y-3">
        <div className="flex items-start justify-between flex-wrap gap-2">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              {isCurrent && <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-orange-500 text-white px-2 py-0.5 rounded-full animate-pulse">● LIVE</span>}
              {slot.isPeakHour && <Badge className="text-[10px] bg-amber-100 text-amber-800 border-amber-300" variant="outline"><Zap className="w-2.5 h-2.5 mr-0.5" />Peak</Badge>}
              <span className="font-semibold text-sm">{slot.activityName ?? "Open Gym"}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {fmtDate(slot.startTime)} · {fmtTime(slot.startTime)} – {fmtTime(slot.endTime)}
            </p>
          </div>
          <div className="text-right">
            <div className="font-bold text-orange-700">{slot.creditCost} Cr</div>
            <div className="text-xs text-muted-foreground">per session</div>
          </div>
        </div>

        {/* Attendance bars */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Fill rate</span>
            <span>{slot.bookedCount + slot.attendedCount} / {slot.totalCapacity} ({fillPct}%)</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
            <div className="h-2 rounded-full bg-blue-400 transition-all" style={{ width: `${fillPct}%` }} />
          </div>
          {(slot.bookedCount + slot.attendedCount) > 0 && (
            <>
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Attendance rate</span>
                <div className="flex items-center gap-2">
                  <span className="text-green-700 font-medium">✓ {slot.attendedCount} attended</span>
                  <span className="text-blue-700">{slot.bookedCount} booked</span>
                </div>
              </div>
              <div className="w-full bg-blue-100 rounded-full h-1.5 overflow-hidden">
                <div className="h-1.5 rounded-full bg-green-500 transition-all" style={{ width: `${attendancePct}%` }} />
              </div>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// SCHEDULE MANAGER TAB
// ══════════════════════════════════════════════════════════════════════════
function getDefaultDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

const DEFAULT_TEMPLATE: BulkSlotRow[] = [
  { startTime: "", endTime: "", totalCapacity: 20, creditCost: 120, activityName: "Morning Yoga", isPeakHour: true },
];

function ScheduleManagerTab({ facilityId }: { facilityId: string | null }) {
  const { toast } = useToast();
  const [baseDate, setBaseDate] = useState(getDefaultDate());
  const [rows, setRows] = useState<BulkSlotRow[]>(DEFAULT_TEMPLATE.map((r) => ({ ...r })));
  const [applyDays, setApplyDays] = useState([true, true, true, true, true, false, false]); // Mon–Sun
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  const bulkCreate = useBulkCreateSlots(facilityId);

  const addRow = () =>
    setRows((r) => [
      ...r,
      { startTime: "", endTime: "", totalCapacity: 20, creditCost: 80, activityName: "Open Gym", isPeakHour: false },
    ]);

  const removeRow = (i: number) => setRows((r) => r.filter((_, idx) => idx !== i));

  const updateRow = (i: number, key: keyof BulkSlotRow, val: string | number | boolean) =>
    setRows((r) => r.map((row, idx) => (idx === i ? { ...row, [key]: val } : row)));

  const handleSubmit = async () => {
    if (!facilityId) return;
    // Build slot list: for each selected day offset from baseDate, for each row
    const base = new Date(baseDate);
    const dayOffset = base.getDay() === 0 ? 6 : base.getDay() - 1; // Monday = 0
    const weekStart = new Date(base);
    weekStart.setDate(base.getDate() - dayOffset);

    const slots: BulkSlotRow[] = [];
    for (let d = 0; d < 7; d++) {
      if (!applyDays[d]) continue;
      const day = new Date(weekStart);
      day.setDate(weekStart.getDate() + d);
      const dateStr = day.toISOString().slice(0, 10);

      for (const row of rows) {
        if (!row.startTime || !row.endTime) continue;
        slots.push({
          ...row,
          startTime: `${dateStr}T${row.startTime}:00+05:30`,
          endTime: `${dateStr}T${row.endTime}:00+05:30`,
        });
      }
    }

    if (slots.length === 0) {
      toast({ title: "Nothing to create", description: "Fill in times and select at least one day.", variant: "destructive" });
      return;
    }

    try {
      const res = await bulkCreate.mutateAsync(slots);
      toast({ title: `✅ ${res.created} slots created`, description: "Schedule uploaded successfully" });
    } catch (e) {
      toast({ title: "Upload failed", description: e instanceof Error ? e.message : "Error", variant: "destructive" });
    }
  };

  return (
    <div className="space-y-6">
      {/* Week picker */}
      <Card className="border-2 border-orange-400">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="w-5 h-5 text-orange-600" />
            Week Selection & Day Filter
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="space-y-1">
              <Label className="text-xs">Week containing date</Label>
              <Input
                type="date"
                value={baseDate}
                onChange={(e) => setBaseDate(e.target.value)}
                className="w-44"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Apply to days</Label>
              <div className="flex gap-1">
                {DAYS.map((d, i) => (
                  <button
                    key={d}
                    onClick={() => setApplyDays((prev) => prev.map((v, idx) => (idx === i ? !v : v)))}
                    className={`w-9 h-9 rounded-lg text-xs font-bold border-2 transition-colors ${
                      applyDays[i]
                        ? "bg-orange-500 text-white border-orange-500"
                        : "bg-white text-muted-foreground border-gray-200"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Session template builder */}
      <Card className="border-2 border-orange-300">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center justify-between text-base">
            <span className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-orange-600" />
              Session Templates
            </span>
            <Button size="sm" variant="outline" onClick={addRow} className="border-orange-400 text-orange-700">
              <Plus className="w-4 h-4 mr-1" />Add Row
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {rows.map((row, i) => (
            <div key={i} className="grid grid-cols-1 md:grid-cols-6 gap-2 items-end p-3 bg-orange-50 rounded-xl border border-orange-200">
              {/* Activity name */}
              <div className="md:col-span-2 space-y-1">
                <Label className="text-[10px]">Activity</Label>
                <Select value={row.activityName} onValueChange={(v) => updateRow(i, "activityName", v)}>
                  <SelectTrigger className="text-xs h-9">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ACTIVITIES.map((a) => (
                      <SelectItem key={a} value={a}>{a}</SelectItem>
                    ))}
                    <SelectItem value="Custom">Custom…</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {/* Start time */}
              <div className="space-y-1">
                <Label className="text-[10px]">Start</Label>
                <Input type="time" value={row.startTime} onChange={(e) => updateRow(i, "startTime", e.target.value)} className="h-9 text-xs" />
              </div>
              {/* End time */}
              <div className="space-y-1">
                <Label className="text-[10px]">End</Label>
                <Input type="time" value={row.endTime} onChange={(e) => updateRow(i, "endTime", e.target.value)} className="h-9 text-xs" />
              </div>
              {/* Capacity */}
              <div className="space-y-1">
                <Label className="text-[10px]">Capacity</Label>
                <Input type="number" min={1} max={200} value={row.totalCapacity} onChange={(e) => updateRow(i, "totalCapacity", Number(e.target.value))} className="h-9 text-xs" />
              </div>
              {/* Credit cost + peak toggle + delete */}
              <div className="space-y-1">
                <Label className="text-[10px]">Credits</Label>
                <div className="flex items-center gap-1.5">
                  <Input type="number" min={1} value={row.creditCost} onChange={(e) => updateRow(i, "creditCost", Number(e.target.value))} className="h-9 text-xs w-20" />
                  <button
                    title={row.isPeakHour ? "Peak hour (click to toggle)" : "Non-peak (click to toggle)"}
                    onClick={() => updateRow(i, "isPeakHour", !row.isPeakHour)}
                    className={`shrink-0 p-1.5 rounded-lg border text-xs transition-colors ${row.isPeakHour ? "bg-amber-500 text-white border-amber-500" : "bg-white text-muted-foreground border-gray-200"}`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                  </button>
                  {rows.length > 1 && (
                    <button onClick={() => removeRow(i)} className="shrink-0 p-1.5 rounded-lg border border-red-200 text-red-400 hover:bg-red-50 transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-2 mt-2">
            <Zap className="w-3.5 h-3.5 text-amber-500" />
            <span className="text-[11px] text-muted-foreground">Lightning bolt = Peak Hour (higher pricing)</span>
          </div>
        </CardContent>
      </Card>

      <Button
        onClick={handleSubmit}
        disabled={!facilityId || bulkCreate.isPending}
        className="w-full bg-orange-500 hover:bg-orange-600 text-white h-12 text-base font-semibold"
      >
        {bulkCreate.isPending ? (
          <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Uploading…</>
        ) : (
          <><Calendar className="w-5 h-5 mr-2" />Upload Week Schedule</>
        )}
      </Button>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ══════════════════════════════════════════════════════════════════════════
export default function PartnerDeskPage() {
  const facilitiesQuery = useListMyFacilities();
  const facilities = facilitiesQuery.data ?? [];
  const [selectedFacilityId, setSelectedFacilityId] = useState<string | null>(null);

  const selected = facilities.find((f) => f.id === selectedFacilityId);

  // Auto-select first facility
  useEffect(() => {
    if (!selectedFacilityId && facilities.length > 0) {
      setSelectedFacilityId(facilities[0].id);
    }
  }, [facilities, selectedFacilityId]);

  return (
    <div className="container max-w-5xl mx-auto px-4 py-6 pb-24 md:pb-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Partner Desk</h1>
          <p className="text-muted-foreground mt-1">
            Schedule sessions · Track attendance · Scan member QR codes
          </p>
        </div>
        <Badge className="border-orange-400 text-orange-800 bg-orange-100" variant="outline">
          Phase 1 Pilot · Attendance System
        </Badge>
      </div>

      {/* Facility selector */}
      <Card className="border-2 border-orange-400 bg-orange-50">
        <CardContent className="pt-4 pb-4">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-orange-600" />
              <span className="font-semibold text-sm">Active Facility:</span>
            </div>
            {facilities.length === 0 ? (
              <span className="text-muted-foreground text-sm">No facilities yet — create one in Partner → Facilities tab</span>
            ) : (
              <Select value={selectedFacilityId ?? ""} onValueChange={setSelectedFacilityId}>
                <SelectTrigger className="w-64 border-orange-300">
                  <SelectValue placeholder="Select facility…" />
                </SelectTrigger>
                <SelectContent>
                  {facilities.map((f) => (
                    <SelectItem key={f.id} value={f.id}>
                      {f.name} · {f.type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            {selected && (
              <span className="text-xs text-muted-foreground">
                Base cost: {selected.baseCreditCost} Cr · {selected.city}
              </span>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="attendance">
        <TabsList className="h-auto w-full flex-wrap sm:inline-flex sm:w-fit bg-orange-100 border border-orange-300">
          <TabsTrigger value="attendance" className="data-[state=active]:bg-orange-500 data-[state=active]:text-white">
            <Users className="w-4 h-4 mr-1.5" />Attendance Desk
          </TabsTrigger>
          <TabsTrigger value="schedule" className="data-[state=active]:bg-orange-500 data-[state=active]:text-white">
            <Calendar className="w-4 h-4 mr-1.5" />Schedule Manager
          </TabsTrigger>
          <TabsTrigger value="scanner" className="data-[state=active]:bg-orange-500 data-[state=active]:text-white">
            <QrCode className="w-4 h-4 mr-1.5" />QR Scanner
          </TabsTrigger>
        </TabsList>

        <TabsContent value="attendance" className="mt-4">
          <AttendanceDeskTab facilityId={selectedFacilityId} />
        </TabsContent>
        <TabsContent value="schedule" className="mt-4">
          <ScheduleManagerTab facilityId={selectedFacilityId} />
        </TabsContent>
        <TabsContent value="scanner" className="mt-4">
          <QrScannerTab facilityId={selectedFacilityId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
